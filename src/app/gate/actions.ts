"use server";

import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { type CheckInOutcome, CheckInOutcomeSchema } from "@/types/gatekeeper";

const ScanSchema = z.object({
  session_id: z.uuid(),
  qr_token: z.string().trim().min(1).max(512),
  /** Set when a scan stored offline is sent later. */
  scanned_at: z.iso.datetime({ offset: true }).optional(),
});

export type CheckInAnswer = { ok: true; outcome: CheckInOutcome } | { ok: false; error: string; retry: boolean };

/** POST /check-ins: the backend checks the QR signature, gate hours and duplicates. */
export async function checkInAction(input: z.input<typeof ScanSchema>): Promise<CheckInAnswer> {
  const parsed = ScanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That scan couldn't be read. Try again.", retry: false };

  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again to keep scanning.", retry: false };

  const { session_id, qr_token, scanned_at } = parsed.data;
  const result = await apiRequest("/check-ins", {
    method: "POST",
    token,
    body: {
      qr_token,
      event_session_id: session_id,
      is_offline_sync: scanned_at !== undefined,
      ...(scanned_at ? { scanned_at } : {}),
    },
    schema: CheckInOutcomeSchema,
  });
  if (result.ok) return { ok: true, outcome: result.data };

  // 0 and 5xx: the scan never counted, so an offline-queued one can be sent again.
  const retry = result.status === 0 || result.status >= 500;
  if (result.status === 403) return { ok: false, error: "You aren't assigned to this event.", retry };
  if (result.status === 401) return { ok: false, error: "Your session ended. Sign in again to keep scanning.", retry };
  return { ok: false, error: result.message, retry };
}
