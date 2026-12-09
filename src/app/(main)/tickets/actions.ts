"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getTicketQr } from "@/lib/api/tickets";
import { getAccessToken } from "@/lib/auth/session";
import { type TicketQr, TicketTransferSchema } from "@/types/ticket";

/** The next rotating QR payload for an e-ticket on screen. */
export async function ticketQrAction(ticketId: string): Promise<TicketQr | null> {
  if (!z.uuid().safeParse(ticketId).success) return null;
  return getTicketQr(ticketId);
}

export type TransferResult = { ok: true } | { ok: false; error: string };

/** POST /tickets/{id}/transfers: immediate and final (agreed rule); closed 1 day before the show. */
export async function transferTicketAction(ticketId: string, toEmail: string): Promise<TransferResult> {
  const parsed = TicketTransferSchema.safeParse({ to_email: toEmail });
  if (!z.uuid().safeParse(ticketId).success || !parsed.success) return { ok: false, error: "Enter a valid email." };
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again." };

  const result = await apiRequest(`/tickets/${ticketId}/transfers`, {
    method: "POST",
    token,
    body: parsed.data,
    schema: z.unknown(),
  });
  if (!result.ok) {
    if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
    const known: [RegExp, string][] = [
      [/locked/i, "Transfers are closed from 24 hours before the show."],
      [/no active konsera account/i, "No active Konsera account uses this email. Ask them to sign up first."],
      [/already hold/i, "You can't send a ticket to yourself."],
      [/on hold/i, "This order has a refund request open, so its tickets can't be transferred."],
      [/no longer be transferred|cannot be used/i, "This ticket can no longer be transferred."],
    ];
    const match = known.find(([pattern]) => pattern.test(result.message));
    return { ok: false, error: match?.[1] ?? "We couldn't transfer this ticket. Try again." };
  }
  revalidatePath("/tickets", "layout");
  return { ok: true };
}
