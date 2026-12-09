import "server-only";
import { requireToken } from "@/lib/auth/currentUser";
import { RefundRequestSchema } from "@/types/refund";
import { apiRequest } from "./client";

/** GET /checkout/refund-reviews: refund requests on the signed-in organizer's events (all for an admin). */
export async function getRefundReviews() {
  const result = await apiRequest("/checkout/refund-reviews", {
    token: await requireToken(),
    schema: RefundRequestSchema.array().nullable(),
  });
  return result.ok ? (result.data ?? []) : [];
}
