"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { REFUND_REASONS, type RefundReason } from "@/types/refund";

export type RefundRequestResult = { ok: true } | { ok: false; error: string };

/** POST /checkout/refunds: full amount, whole order (agreed rules, checked again by the backend). */
export async function requestRefundAction(bookingId: string, reason: RefundReason, note: string): Promise<RefundRequestResult> {
  if (!z.uuid().safeParse(bookingId).success || !REFUND_REASONS.includes(reason) || note.length > 500) {
    return { ok: false, error: "Check the form and try again." };
  }
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again." };

  const result = await apiRequest("/checkout/refunds", {
    method: "POST",
    token,
    body: { booking_id: bookingId, reason, ...(note.trim() ? { note: note.trim() } : {}) },
    schema: z.unknown(),
  });
  if (!result.ok) {
    if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
    const known: [RegExp, string][] = [
      [/close 7 days/i, "Refund requests close 7 days before the show."],
      [/already open/i, "A refund request is already open for this order."],
      [/transferred/i, "Orders with a transferred ticket can't be refunded."],
      [/checked-in/i, "Orders with a used ticket can't be refunded."],
      [/only paid/i, "Only paid orders can be refunded."],
    ];
    const match = known.find(([pattern]) => pattern.test(result.message));
    return { ok: false, error: match?.[1] ?? "We couldn't send your request. Try again." };
  }
  revalidatePath("/orders", "layout");
  revalidatePath("/tickets", "layout");
  return { ok: true };
}
