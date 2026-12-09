import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { ConcertEvent, Review, TicketTier } from "@/types/event";
import { apiRequest } from "./client";
import {
  EventCardApiSchema,
  type EventDetailApi,
  EventDetailApiSchema,
  toConcertEvent,
  toLayout,
  toSessions,
  toTiers,
} from "./events";

// The public catalogue (GET /catalog/*): no sign-in needed, so visitors can browse.

/** models.EventCategory: the genres events are filed under. */
export const CategorySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  icon_url: z.string().nullish(),
});
export type Category = z.infer<typeof CategorySchema>;

export async function getCategories() {
  const result = await apiRequest("/catalog/categories", { schema: CategorySchema.array().nullable() });
  return result.ok ? (result.data ?? []) : [];
}

/** The backend pages at most 50 events; the explore page filters on screen, so it reads them all. */
const PAGE_SIZE = 50;
const MAX_PAGES = 10;

/**
 * Upcoming published events (GET /catalog/events), soonest first. `featured` keeps only
 * the hand-picked ones. Cached per render: home, explore and saved share one read.
 */
export const getCatalogEvents = cache(async (featured = false): Promise<ConcertEvent[]> => {
  const out: ConcertEvent[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await apiRequest(
      `/catalog/events?sort=soonest&limit=${PAGE_SIZE}&page=${page}${featured ? "&featured=true" : ""}`,
      { schema: EventCardApiSchema.array().nullable() },
    );
    if (!result.ok) break;
    const items = result.data ?? [];
    for (const card of items) {
      const event = toConcertEvent(card);
      if (event) out.push(event);
    }
    if (items.length < PAGE_SIZE) break;
  }
  return out;
});

/** GET /catalog/events/{key} (slug or id), with sessions and tiers. Null when it is not public. */
export const getCatalogEvent = cache(async (slug: string) => {
  const result = await apiRequest(`/catalog/events/${encodeURIComponent(slug)}`, { schema: EventDetailApiSchema });
  if (!result.ok) return null;
  const detail = result.data;
  const event = toConcertEvent(detail);
  if (!event) return null;
  return { event, detail, sessions: toSessions(detail.sessions), tiers: toTiers(detail.tiers) };
});

/**
 * Tiers as one session sells them: what is left for that session (not sold, not held).
 * A tier that is not sold in the session is left out.
 */
export function tiersForSession(detail: EventDetailApi, sessionId: string): TicketTier[] {
  return toTiers(detail.tiers)
    .map((tier, i) => {
      const stock = detail.tiers[i]?.sessions.find((item) => item.event_session_id === sessionId);
      return stock ? { ...tier, available_quota: Math.max(stock.available, 0) } : null;
    })
    .filter((tier) => tier !== null);
}

const LayoutApiSchema = z.object({
  sections: z.array(z.object({ id: z.uuid(), venue_id: z.uuid(), name: z.string(), capacity: z.int(), is_seated: z.boolean() })).nullable(),
  seats: z
    .array(
      z.object({
        id: z.uuid(),
        venue_section_id: z.uuid(),
        row_label: z.string(),
        seat_number: z.string(),
        coord_x: z.number().nullish().transform((value) => value ?? null),
        coord_y: z.number().nullish().transform((value) => value ?? null),
      }),
    )
    .nullable(),
});

/** GET /catalog/events/{key}/layout: the venue's areas and seats for the seat map. */
export async function getEventLayout(slug: string) {
  const result = await apiRequest(`/catalog/events/${encodeURIComponent(slug)}/layout`, { schema: LayoutApiSchema });
  return toLayout(
    result.ok ? { sections: result.data.sections ?? [], seats: result.data.seats ?? [] } : { sections: [], seats: [] },
  );
}

/** models.PublicReview. */
const PublicReviewSchema = z.object({
  id: z.uuid(),
  rating: z.int().min(1).max(5),
  comment: z.string().nullable(),
  photo_urls: z.array(z.string()).nullable(),
  author_name: z.string(),
  author_avatar_url: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
});

/** GET /catalog/events/{key}/reviews: visible reviews only, newest first. */
export async function getEventReviews(slug: string): Promise<Review[]> {
  const result = await apiRequest(`/catalog/events/${encodeURIComponent(slug)}/reviews`, {
    schema: PublicReviewSchema.array().nullable(),
  });
  if (!result.ok) return [];
  return (result.data ?? []).map((review) => ({
    id: review.id,
    user_full_name: review.author_name || "Fan",
    rating: review.rating,
    comment: review.comment ?? "",
    photo_urls: review.photo_urls ?? [],
    status: "visible",
    created_at: review.created_at,
  }));
}

export type SaleState = { state: "open" } | { state: "upcoming"; opensAt: string } | { state: "ended" };

/** Whether a tier can be bought right now (the backend refuses carts outside the window too). */
export function saleStateOf(tier: TicketTier, now = Date.now()): SaleState {
  if (tier.sale_start_at && Date.parse(tier.sale_start_at) > now) return { state: "upcoming", opensAt: tier.sale_start_at };
  if (tier.sale_end_at && Date.parse(tier.sale_end_at) <= now) return { state: "ended" };
  return { state: "open" };
}
