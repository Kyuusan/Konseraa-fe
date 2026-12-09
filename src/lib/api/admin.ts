import "server-only";
import { z } from "zod";
import { requireToken } from "@/lib/auth/currentUser";
import {
  type AdminEventReview,
  AdminOverviewSchema,
  AdminPayoutSchema,
  AdminTransactionSchema,
  AdminUserSchema,
  type AdminVerification,
  FinanceSummarySchema,
  type ModeratedReview,
  PayoutCandidateSchema,
  type PayoutDue,
  type PendingEventReview,
  type PendingVerification,
} from "@/types/admin";
import { REVIEW_STATUSES } from "@/types/event";
import { LEGAL_ENTITY_TYPES, ORGANIZER_VERIFICATION_STATUSES, OrganizerVerificationSchema } from "@/types/organizer";
import { apiRequest } from "./client";
import { ManagedEventApiSchema, ManagedEventDetailApiSchema, toLayout, toOrganizerEvent, toSessions, toTiers } from "./events";

const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullable()
    .transform((value) => value ?? []);

async function get<T extends z.ZodType>(path: string, schema: T) {
  const result = await apiRequest(path, { token: await requireToken(), schema });
  return result.ok ? result.data : null;
}

export const getAdminOverview = () => get("/admin/overview", AdminOverviewSchema);
export const getFinanceSummary = () => get("/admin/finance", FinanceSummarySchema);

/** Newest first; the admin pages page through them on screen. */
export async function getAdminTransactions(limit = 100) {
  return (await get(`/admin/transactions?limit=${limit}`, list(AdminTransactionSchema))) ?? [];
}

export async function getAdminUsers() {
  return (await get("/admin/users?limit=100", list(AdminUserSchema))) ?? [];
}

export async function getAdminPayouts(statuses?: string[]) {
  const query = statuses?.length ? `?status=${statuses.join(",")}` : "";
  return (await get(`/admin/payouts${query}`, list(AdminPayoutSchema))) ?? [];
}

export async function getPayoutCandidates() {
  return (await get("/admin/payout-candidates", list(PayoutCandidateSchema))) ?? [];
}

/** models.AdminVerification. */
const AdminVerificationApiSchema = z.object({
  organizer: z.object({
    id: z.uuid(),
    company_name: z.string(),
    verification_status: z.enum(ORGANIZER_VERIFICATION_STATUSES),
    legal_entity_type: z.string().nullable(),
  }),
  owner: z.object({ full_name: z.string(), email: z.string(), phone: z.string().nullable() }),
  documents: list(OrganizerVerificationSchema),
  submitted_at: z.iso.datetime({ offset: true }),
  reviewed_at: z.iso.datetime({ offset: true }).nullable(),
  rejection_reason: z.string().nullable(),
});

/** GET /admin/verifications: organizer applications, optionally by status. */
export async function getAdminVerifications(statuses?: string[]): Promise<AdminVerification[]> {
  const query = statuses?.length ? `?status=${statuses.join(",")}` : "";
  const rows = (await get(`/admin/verifications${query}`, list(AdminVerificationApiSchema))) ?? [];
  return rows.map((row) => ({
    ...row,
    organizer: {
      id: row.organizer.id,
      company_name: row.organizer.company_name,
      verification_status: row.organizer.verification_status,
      legal_entity_type: LEGAL_ENTITY_TYPES.find((type) => type === row.organizer.legal_entity_type) ?? "company",
    },
  }));
}

/** GET /admin/events: events in any status, with the review state. */
export async function getAdminEvents(statuses?: string[]) {
  const query = statuses?.length ? `?status=${statuses.join(",")}` : "";
  return (await get(`/admin/events${query}`, list(ManagedEventApiSchema))) ?? [];
}

/** Dashboard rows: events waiting for review, oldest first. */
export async function getPendingEventReviews(): Promise<PendingEventReview[]> {
  const events = await getAdminEvents(["pending_review"]);
  return events
    .map((event) => ({
      event_id: event.id,
      title: event.title,
      organizer_name: event.organizer_name,
      city: event.venue.city,
      starts_at: event.starts_at,
      submitted_at: event.submitted_at ?? event.updated_at,
      is_resubmission: event.is_resubmission,
    }))
    .toSorted((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at));
}

/** Dashboard rows: organizer applications waiting for a decision, oldest first. */
export async function getPendingVerifications(): Promise<PendingVerification[]> {
  const rows = await getAdminVerifications(["pending", "in_review"]);
  return rows
    .map((row) => ({
      organizer_id: row.organizer.id,
      organizer_name: row.organizer.company_name,
      legal_entity_type: row.organizer.legal_entity_type,
      owner_name: row.owner.full_name,
      status: row.organizer.verification_status,
      submitted_at: row.submitted_at,
    }))
    .toSorted((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at));
}

/** Dashboard rows: scheduled payouts, soonest first. */
export async function getPayoutsDue(): Promise<PayoutDue[]> {
  const payouts = await getAdminPayouts(["scheduled", "processing"]);
  return payouts
    .map(({ id, organizer_name, event_title, net_amount, scheduled_at }) => ({
      id,
      organizer_name,
      event_title,
      net_amount,
      scheduled_at,
    }))
    .toSorted((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at));
}

const PermitSchema = z.object({ id: z.uuid(), url: z.string() });

/**
 * The event review queue: every event waiting for review or already decided, with
 * the detail an admin checks (sessions, tiers, layout, permit). Published = approved
 * (approval publishes at once).
 */
export async function getEventReviews(): Promise<AdminEventReview[]> {
  const token = await requireToken();
  const events = await getAdminEvents(["pending_review", "approved", "published", "rejected"]);

  const reviews = await Promise.all(
    events.map(async (event): Promise<AdminEventReview | null> => {
      const [detail, permit] = await Promise.all([
        apiRequest(`/admin/events/${event.id}`, { token, schema: ManagedEventDetailApiSchema }),
        apiRequest(`/events/${event.id}/permit`, { token, schema: PermitSchema }),
      ]);
      if (!detail.ok) return null;
      const item = detail.data;
      const card = toOrganizerEvent(event);
      const status = event.status === "pending_review" ? "pending_review" : event.status === "rejected" ? "rejected" : "approved";
      return {
        event_id: event.id,
        title: event.title,
        organizer_name: event.organizer_name,
        description: card.description,
        poster_url: card.poster_url,
        categories: event.categories,
        venue: card.venue,
        address: item.venue.address,
        sessions: toSessions(item.sessions),
        tiers: toTiers(item.tiers),
        layout: toLayout(item.layout),
        permit_url: permit.ok ? permit.data.url : null,
        status,
        is_resubmission: event.is_resubmission,
        previous_rejection_reason: event.is_resubmission && status === "pending_review" ? event.rejection_reason : null,
        rejection_reason: status === "rejected" ? event.rejection_reason : null,
        submitted_at: event.submitted_at ?? event.updated_at,
        decided_at: status === "approved" ? (event.approved_at ?? event.updated_at) : status === "rejected" ? event.updated_at : null,
      };
    }),
  );
  return reviews
    .filter((review) => review !== null)
    .toSorted((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at));
}

/** models.AdminReview: GET /admin/reviews. */
const AdminReviewApiSchema = z.object({
  id: z.uuid(),
  event_id: z.uuid(),
  rating: z.int().min(1).max(5),
  comment: z.string().nullish(),
  photo_urls: z.array(z.string()).nullish(),
  status: z.string(),
  created_at: z.iso.datetime({ offset: true }),
  author_name: z.string(),
  event_title: z.string(),
  event_slug: z.string(),
});

/** Every review for moderation, newest first. */
export async function getModerationQueue(): Promise<ModeratedReview[]> {
  const reviews = (await get("/admin/reviews", list(AdminReviewApiSchema))) ?? [];
  return reviews.map((review) => ({
    review: {
      id: review.id,
      user_full_name: review.author_name || "Ticket holder",
      rating: review.rating,
      comment: review.comment ?? "",
      photo_urls: review.photo_urls ?? [],
      // "reported" counts as still visible until an admin hides it.
      status: REVIEW_STATUSES.find((status) => status === review.status) ?? "visible",
      created_at: review.created_at,
    },
    show_title: review.event_title,
    event_slug: review.event_slug,
  }));
}
