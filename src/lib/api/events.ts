import "server-only";
import { z } from "zod";
import { requireToken } from "@/lib/auth/currentUser";
import {
  type ConcertEvent,
  EVENT_STATUSES,
  type EventSession,
  TICKET_TIER_TYPES,
  type TicketTier,
  VENUE_TYPES,
  type VenueLayout,
} from "@/types/event";
import type { OrganizerEvent } from "@/types/organizer";
import { apiRequest } from "./client";

// konsera-backend models/catalog_model.go: EventCard and ManagedEvent, mapped onto the
// shapes the screens already use.

const IsoDateTime = z.iso.datetime({ offset: true });

/**
 * Stand-in artwork for an event without a poster or banner yet (drafts). A data URL,
 * so next/image shows it without another host.
 */
export const ARTWORK_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 5"><rect width="4" height="5" fill="#17171c"/><circle cx="2" cy="2.5" r="0.6" fill="#C6FF3D" fill-opacity="0.35"/></svg>',
  );

export const VenueSummaryApiSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  type: z.enum(VENUE_TYPES),
  address: z.string(),
  city: z.string(),
  province: z.string().nullable(),
  country: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  total_capacity: z.int().nonnegative(),
  timezone: z.string(),
});

export const EventCardApiSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  poster_url: z.string().nullable(),
  banner_url: z.string().nullable(),
  status: z.enum(EVENT_STATUSES),
  is_featured: z.boolean(),
  min_price: z.number().nullable(),
  max_price: z.number().nullable(),
  starts_at: IsoDateTime.nullable(),
  ends_at: IsoDateTime.nullable(),
  venue: VenueSummaryApiSchema,
  categories: z.array(z.string()).nullable().transform((value) => value ?? []),
  /** Average of visible reviews across the organizer's events; null until there are any. Catalog only. */
  organizer_rating: z.number().nullish().transform((value) => value ?? null),
  organizer_review_count: z.int().nonnegative().optional().default(0),
});
export type EventCardApi = z.infer<typeof EventCardApiSchema>;

export const ManagedEventApiSchema = EventCardApiSchema.extend({
  organizer_id: z.uuid(),
  organizer_name: z.string(),
  rejection_reason: z.string().nullable(),
  is_resubmission: z.boolean(),
  submitted_at: IsoDateTime.nullable(),
  approved_at: IsoDateTime.nullable(),
  updated_at: IsoDateTime,
  tickets_sold: z.int().nonnegative(),
  ticket_capacity: z.int().nonnegative(),
  gross_revenue: z.number(),
});
export type ManagedEventApi = z.infer<typeof ManagedEventApiSchema>;

const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullable()
    .transform((value) => value ?? []);

const CatalogArtistSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  photo_url: z.string().nullable(),
  role: z.string(),
  performance_order: z.int().nullable(),
  stage_time: IsoDateTime.nullable(),
});

export const CatalogSessionSchema = z.object({
  id: z.uuid(),
  session_name: z.string().nullable(),
  start_at: IsoDateTime,
  end_at: IsoDateTime,
  gate_open_at: IsoDateTime,
  gate_close_at: IsoDateTime,
  status: z.string(),
  artists: list(CatalogArtistSchema),
});

export const CatalogTierSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  tier_type: z.enum(TICKET_TIER_TYPES),
  price: z.number(),
  max_per_transaction: z.int(),
  venue_section_id: z.uuid().nullable(),
  is_seated: z.boolean(),
  sale_start_at: IsoDateTime.nullable(),
  sale_end_at: IsoDateTime.nullable(),
  allow_reentry: z.boolean().optional().default(false),
  sessions: list(
    z.object({ event_session_id: z.uuid(), available: z.int(), total_quota: z.int(), sold: z.int() }),
  ),
});

const VenueLayoutApiSchema = z.object({
  sections: list(
    z.object({ id: z.uuid(), venue_id: z.uuid(), name: z.string(), capacity: z.int(), is_seated: z.boolean() }),
  ),
  seats: list(
    z.object({
      id: z.uuid(),
      venue_section_id: z.uuid(),
      row_label: z.string(),
      seat_number: z.string(),
      coord_x: z.number().nullish().transform((value) => value ?? null),
      coord_y: z.number().nullish().transform((value) => value ?? null),
    }),
  ),
});

/** models.EventDetail: the public event page (GET /catalog/events/{key}). */
export const EventDetailApiSchema = EventCardApiSchema.extend({
  terms_and_conditions: z.string().nullable(),
  refund_policy: z.string().nullable(),
  organizer_name: z.string(),
  sessions: list(CatalogSessionSchema),
  tiers: list(CatalogTierSchema),
});
export type EventDetailApi = z.infer<typeof EventDetailApiSchema>;

/** models.ManagedEventDetail: an event as its organizer or an admin manages it. */
export const ManagedEventDetailApiSchema = EventDetailApiSchema.extend({
  organizer_id: z.uuid(),
  rejection_reason: z.string().nullable(),
  is_resubmission: z.boolean(),
  submitted_at: IsoDateTime.nullable(),
  layout: VenueLayoutApiSchema.nullable(),
});
export type ManagedEventDetailApi = z.infer<typeof ManagedEventDetailApiSchema>;

export const toSessions = (sessions: EventDetailApi["sessions"]): EventSession[] =>
  sessions.map((session) => ({
    id: session.id,
    session_name: session.session_name ?? "Main show",
    start_at: session.start_at,
    end_at: session.end_at,
    artists: session.artists.map((artist) => ({
      id: artist.id,
      name: artist.name,
      photo_url: artist.photo_url || ARTWORK_PLACEHOLDER,
    })),
  }));

/** One row per tier; the quota shown is the largest per-session quota (the same in every session). */
export const toTiers = (tiers: EventDetailApi["tiers"]): TicketTier[] =>
  tiers.map((tier) => ({
    id: tier.id,
    name: tier.name,
    tier_type: tier.tier_type,
    price: tier.price,
    max_per_transaction: Math.max(tier.max_per_transaction, 1),
    available_quota: Math.max(0, ...tier.sessions.map((session) => session.total_quota)),
    venue_section_id: tier.venue_section_id,
    is_seated: tier.is_seated,
    sale_start_at: tier.sale_start_at,
    sale_end_at: tier.sale_end_at,
    allow_reentry: tier.allow_reentry,
  }));

export const toLayout = (layout: ManagedEventDetailApi["layout"]): VenueLayout => ({
  sections: (layout?.sections ?? []).map((section) => ({ ...section, capacity: Math.max(section.capacity, 1) })),
  seats: layout?.seats ?? [],
});

function eventFields(card: EventCardApi) {
  const poster = card.poster_url || card.banner_url || ARTWORK_PLACEHOLDER;
  return {
    id: card.id,
    title: card.title,
    slug: card.slug,
    description: card.description ?? "",
    poster_url: poster,
    banner_url: card.banner_url || poster,
    status: card.status,
    min_price: card.min_price ?? 0,
    max_price: card.max_price ?? 0,
    categories: card.categories,
    organizer_rating: card.organizer_rating,
    organizer_review_count: card.organizer_review_count,
    venue: {
      id: card.venue.id,
      name: card.venue.name,
      type: card.venue.type,
      city: card.venue.city,
      latitude: card.venue.latitude ?? 0,
      longitude: card.venue.longitude ?? 0,
      total_capacity: card.venue.total_capacity,
      timezone: card.venue.timezone,
    },
  };
}

/** Public catalog events always have sessions, so they always have a start. */
export function toConcertEvent(card: EventCardApi): ConcertEvent | null {
  if (!card.starts_at) return null;
  return { ...eventFields(card), starts_at: card.starts_at };
}

export function toOrganizerEvent(event: ManagedEventApi): OrganizerEvent {
  return {
    ...eventFields(event),
    starts_at: event.starts_at,
    tickets_sold: event.tickets_sold,
    ticket_capacity: event.ticket_capacity,
    gross_revenue: event.gross_revenue,
    rejection_reason: event.rejection_reason,
    updated_at: event.updated_at,
  };
}

/**
 * One of the signed-in organizer's events with its sessions, tiers and venue layout
 * (GET /organizer/events/{key}, key = id or slug). Sales come from the event list.
 */
export async function getOrganizerEventDetail(key: string) {
  const token = await requireToken();
  const [detail, events] = await Promise.all([
    apiRequest(`/organizer/events/${encodeURIComponent(key)}`, { token, schema: ManagedEventDetailApiSchema }),
    getOrganizerEvents(),
  ]);
  if (!detail.ok) return null;
  const item = detail.data;
  const listed = events.find((event) => event.id === item.id);
  const event: OrganizerEvent = listed ?? {
    ...eventFields(item),
    starts_at: item.starts_at,
    tickets_sold: 0,
    ticket_capacity: 0,
    gross_revenue: 0,
    rejection_reason: item.rejection_reason,
    updated_at: item.submitted_at ?? new Date(0).toISOString(),
  };
  return {
    event,
    sessions: toSessions(item.sessions),
    tiers: toTiers(item.tiers),
    layout: toLayout(item.layout),
    address: item.venue.address,
  };
}

/** GET /organizer/events: the signed-in organizer's events, any status. */
export async function getOrganizerEvents(statuses?: string[]) {
  const query = statuses?.length ? `?status=${encodeURIComponent(statuses.join(","))}` : "";
  const result = await apiRequest(`/organizer/events${query}`, {
    token: await requireToken(),
    schema: ManagedEventApiSchema.array().nullable(),
  });
  return result.ok ? (result.data ?? []).map(toOrganizerEvent) : [];
}
