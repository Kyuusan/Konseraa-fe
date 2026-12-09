"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { type ReviewDecision, ReviewDecisionSchema } from "@/types/admin";
import { REFUND_REQUEST_STATUSES } from "@/types/refund";

/** models.Refund: what PUT /checkout/refunds/{id} returns. */
const RefundApiSchema = z.object({
  status: z.enum(REFUND_REQUEST_STATUSES),
  rejection_reason: z.string().nullish().transform((value) => value ?? null),
  decided_at: z.iso.datetime({ offset: true }).nullish().transform((value) => value ?? null),
});

export type RefundDecisionResult =
  | { ok: true; data: z.infer<typeof RefundApiSchema> }
  | { ok: false; error: string };

/** The organizer approves (full refund) or rejects (with a reason) a request on their event. */
export async function decideRefundAction(id: string, decision: ReviewDecision): Promise<RefundDecisionResult> {
  const parsed = ReviewDecisionSchema.safeParse(decision);
  if (!z.uuid().safeParse(id).success || !parsed.success) return { ok: false, error: "Check the decision and try again." };
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again." };

  const body = parsed.data.approved
    ? { status: "approved" }
    : { status: "rejected", rejection_reason: parsed.data.rejection_reason };
  const result = await apiRequest(`/checkout/refunds/${id}`, { method: "PUT", token, body, schema: RefundApiSchema });
  if (!result.ok) {
    if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
    if (/already|decided|not requested/i.test(result.message)) {
      return { ok: false, error: "This request was already decided. Refresh the page." };
    }
    return { ok: false, error: "We couldn't save the decision. Try again." };
  }
  revalidatePath("/organizer/refunds");
  return { ok: true, data: result.data };
}
