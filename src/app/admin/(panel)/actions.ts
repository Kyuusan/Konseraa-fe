"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import {
  type AdminPayout,
  AdminPayoutSchema,
  type AdminUser,
  AdminUserSchema,
  ForceRefundSchema,
  type ReviewDecision,
  ReviewDecisionSchema,
} from "@/types/admin";
import { type ReportDecision, ReportDecisionSchema } from "@/types/community";
import { REVIEW_STATUSES } from "@/types/event";
import { type PayoutStatusChange, PayoutStatusChangeSchema } from "@/types/payout";
import { USER_STATUSES } from "@/types/user";
import { type CommissionForm, CommissionFormSchema, type MaintenanceForm, MaintenanceFormSchema } from "@/types/system";

// Every admin decision goes to the backend, which checks the role, the rules and
// the state again, and writes the audit log.

export type AdminResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const Id = z.uuid();
const SIGNED_OUT = {
  ok: false,
  error: "Your session ended. Sign in again.",
} as const;
const BAD_INPUT = {
  ok: false,
  error: "Check the details and try again.",
} as const;

/** Admin 4xx messages are written for people (e.g. "This payout was already paid"); others are not shown. */
function failure(result: { status: number; message: string }, fallback: string): AdminResult<never> {
  if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
  if (result.status === 404)
    return {
      ok: false,
      error: "This item no longer exists. Refresh the page.",
    };
  if (result.status === 409 || result.status === 403 || (result.status === 400 && !/^invalid request$/i.test(result.message))) {
    return {
      ok: false,
      error: result.message.charAt(0).toUpperCase() + result.message.slice(1),
    };
  }
  return { ok: false, error: fallback };
}

async function send<T extends z.ZodType>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body: unknown,
  schema: T,
  fallback: string,
  page: string,
): Promise<AdminResult<z.infer<T>>> {
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;
  const result = await apiRequest(path, { method, token, body, schema });
  if (!result.ok) return failure(result, fallback);
  revalidatePath(page);
  revalidatePath("/admin/dashboard");
  return { ok: true, data: result.data };
}

const decisionBody = (decision: ReviewDecision) =>
  decision.approved ? { approved: true } : { approved: false, rejection_reason: decision.rejection_reason };

/** PUT /admin/events/{id}/review: approving publishes the event at once (agreed rule). */
export async function decideEventAction(eventId: string, decision: ReviewDecision): Promise<AdminResult> {
  const parsed = ReviewDecisionSchema.safeParse(decision);
  if (!Id.safeParse(eventId).success || !parsed.success) return BAD_INPUT;
  const result = await send(
    `/admin/events/${eventId}/review`,
    "PUT",
    decisionBody(parsed.data),
    z.unknown(),
    "We couldn't save the decision. Try again.",
    "/admin/events",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** PUT /admin/verifications/{organizer_id}: approving needs the private KTP to be uploaded. */
export async function decideVerificationAction(organizerId: string, decision: ReviewDecision): Promise<AdminResult> {
  const parsed = ReviewDecisionSchema.safeParse(decision);
  if (!Id.safeParse(organizerId).success || !parsed.success) return BAD_INPUT;
  const result = await send(
    `/admin/verifications/${organizerId}`,
    "PUT",
    decisionBody(parsed.data),
    z.unknown(),
    "We couldn't save the decision. Try again.",
    "/admin/verifications",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** PUT /admin/reviews/{id}/status: hide a review that breaks the rules, or show it again. */
export async function moderateReviewAction(reviewId: string, status: (typeof REVIEW_STATUSES)[number]): Promise<AdminResult> {
  if (!Id.safeParse(reviewId).success || !REVIEW_STATUSES.includes(status)) return BAD_INPUT;
  const result = await send(
    `/admin/reviews/${reviewId}/status`,
    "PUT",
    { status },
    z.unknown(),
    "We couldn't change the review. Try again.",
    "/admin/reviews",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** PUT /admin/users/{id}/status: suspend, ban or restore an account. */
export async function setUserStatusAction(userId: string, status: (typeof USER_STATUSES)[number]): Promise<AdminResult<AdminUser>> {
  if (!Id.safeParse(userId).success || !USER_STATUSES.includes(status)) return BAD_INPUT;
  return send(
    `/admin/users/${userId}/status`,
    "PUT",
    { status },
    AdminUserSchema,
    "We couldn't change this account. Try again.",
    "/admin/users",
  );
}

/** POST /admin/payouts: schedule the payout of a finished event (amounts come from the backend). */
export async function schedulePayoutAction(eventId: string): Promise<AdminResult<AdminPayout>> {
  if (!Id.safeParse(eventId).success) return BAD_INPUT;
  return send(
    "/admin/payouts",
    "POST",
    { event_id: eventId },
    AdminPayoutSchema,
    "We couldn't schedule this payout. Try again.",
    "/admin/transactions",
  );
}

/** PUT /admin/payouts/{id}: move a payout on, e.g. mark it paid with the bank transfer reference. */
export async function updatePayoutAction(payoutId: string, change: PayoutStatusChange): Promise<AdminResult<AdminPayout>> {
  const parsed = PayoutStatusChangeSchema.safeParse(change);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? BAD_INPUT.error,
    };
  if (!Id.safeParse(payoutId).success) return BAD_INPUT;
  return send(
    `/admin/payouts/${payoutId}`,
    "PUT",
    parsed.data,
    AdminPayoutSchema,
    "We couldn't update this payout. Try again.",
    "/admin/transactions",
  );
}

/** POST /admin/bookings/{key}/refund: force majeure refund that skips the buyer rules. */
export async function forceRefundAction(bookingKey: string, reason: string): Promise<AdminResult> {
  const parsed = ForceRefundSchema.safeParse({ reason });
  if (!parsed.success || !/^[\w-]{1,64}$/.test(bookingKey))
    return {
      ok: false,
      error: parsed.error?.issues[0]?.message ?? "Check the reason.",
    };
  const result = await send(
    `/admin/bookings/${encodeURIComponent(bookingKey)}/refund`,
    "POST",
    parsed.data,
    z.unknown(),
    "We couldn't refund this order. Try again.",
    "/admin/transactions",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** PUT /admin/reports/{id}: resolve or dismiss a report; resolving can also hide the reported review or post. */
export async function decideReportAction(reportId: string, decision: ReportDecision): Promise<AdminResult> {
  const parsed = ReportDecisionSchema.safeParse(decision);
  if (!Id.safeParse(reportId).success || !parsed.success) return BAD_INPUT;
  const body = { ...parsed.data, note: parsed.data.note || undefined };
  const result = await send(
    `/admin/reports/${reportId}`,
    "PUT",
    body,
    z.unknown(),
    "We couldn't save the decision. Try again.",
    "/admin/reports",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** PUT /admin/settings/maintenance: everyone but admins sees the maintenance page while it is on. */
export async function setMaintenanceAction(form: MaintenanceForm): Promise<AdminResult> {
  const parsed = MaintenanceFormSchema.safeParse(form);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? BAD_INPUT.error,
    };
  const result = await send(
    "/admin/settings/maintenance",
    "PUT",
    parsed.data,
    z.unknown(),
    "We couldn't save the setting. Try again.",
    "/admin/system",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** POST /admin/commissions: a new platform fee rate, effective now, for everyone or one organizer or event. */
export async function addCommissionAction(form: CommissionForm): Promise<AdminResult> {
  const parsed = CommissionFormSchema.safeParse(form);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? BAD_INPUT.error,
    };
  const body = {
    ...parsed.data,
    scope_ref_id: parsed.data.scope === "global" ? undefined : parsed.data.scope_ref_id,
  };
  const result = await send("/admin/commissions", "POST", body, z.unknown(), "We couldn't save the fee. Try again.", "/admin/system");
  return result.ok ? { ok: true, data: undefined } : result;
}

/** DELETE /admin/commissions/{id}: remove a fee rate; the next rate in line applies again. */
export async function deleteCommissionAction(commissionId: string): Promise<AdminResult> {
  if (!Id.safeParse(commissionId).success) return BAD_INPUT;
  const result = await send(
    `/admin/commissions/${commissionId}`,
    "DELETE",
    undefined,
    z.unknown(),
    "We couldn't remove the fee. Try again.",
    "/admin/system",
  );
  return result.ok ? { ok: true, data: undefined } : result;
}
