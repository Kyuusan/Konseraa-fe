"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCategories } from "@/lib/api/catalog";
import { apiRequest } from "@/lib/api/client";
import { ManagedEventDetailApiSchema } from "@/lib/api/events";
import { getAccessToken } from "@/lib/auth/session";
import { GATE_CLOSES_HOURS_AFTER, GATE_OPENS_HOURS_BEFORE } from "@/lib/constants";
import { zonedIso } from "@/lib/timezone";
import {
  EventBasicsFormSchema,
  EventSectionFormSchema,
  EventSessionFormSchema,
  EventTierFormSchema,
  EventVenueFormSchema,
} from "@/types/eventForm";

// The wizard is one form on screen but many records in konsera-backend: venue,
// areas and seats, event, artwork, permit, sessions with their line-up, tiers with a
// quota per session, then the submission for review. A draft or rejected event is
// saved again in place: its sessions, tiers and areas are replaced.

export type SubmitEventResult =
  | { ok: true; slug: string }
  /** event_id: the draft that was saved before the failure, so a retry continues it. */
  | { ok: false; error: string; eventId?: string };

const HOUR = 60 * 60 * 1000;
const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PERMIT_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const keyed = <T extends z.ZodType>(schema: T) => z.intersection(schema, z.object({ key: z.string() }));

const ValuesSchema = z.object({
  basics: EventBasicsFormSchema,
  venue: EventVenueFormSchema,
  sections: z.array(keyed(EventSectionFormSchema)),
  sessions: z.array(keyed(EventSessionFormSchema)).min(1),
  tiers: z.array(keyed(EventTierFormSchema)).min(1),
});

const WithId = z.object({ id: z.uuid() });

const fileOf = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return value instanceof File && value.size > 0 ? value : null;
};

/** "Nada Kota Fest 2026" → "nada-kota-fest-2026-k3x9": unique enough without a lookup. */
const slugFor = (title: string) =>
  `${title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)}-${Math.random().toString(36).slice(2, 6)}`;

class StepError extends Error {}

export async function submitEventAction(formData: FormData): Promise<SubmitEventResult> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(String(formData.get("values") ?? ""));
  } catch {
    return { ok: false, error: "The form couldn't be read. Try again." };
  }
  const parsed = ValuesSchema.safeParse(parsedJson);
  if (!parsed.success) return { ok: false, error: "Some fields need attention. Go back through the steps and check them." };
  const values = parsed.data;

  const poster = fileOf(formData, "poster");
  const banner = fileOf(formData, "banner");
  const permit = fileOf(formData, "permit");
  for (const image of [poster, banner]) {
    if (image && (image.size > MAX_BYTES || !IMAGE_TYPES.includes(image.type))) {
      return { ok: false, error: "Use JPG, PNG or WebP artwork up to 5 MB." };
    }
  }
  if (permit && (permit.size > MAX_BYTES || !PERMIT_TYPES.includes(permit.type))) {
    return { ok: false, error: "Use a PDF, JPG or PNG permit up to 5 MB." };
  }

  const signedIn = await getAccessToken();
  if (!signedIn) return { ok: false, error: "Your session ended. Sign in again." };
  const token: string = signedIn;

  const existingId = z.uuid().safeParse(formData.get("event_id"));
  let eventId = existingId.success ? existingId.data : undefined;
  if (!eventId && (!poster || !banner || !permit)) {
    return { ok: false, error: "Add the poster, the banner and the permit before submitting." };
  }

  /** One backend call; a failure stops the whole save with a message for that step. */
  async function call<T extends z.ZodType>(
    path: string,
    init: { method: "POST" | "PUT" | "DELETE"; body?: unknown; form?: FormData },
    schema: T,
    step: string,
  ): Promise<z.infer<T>> {
    const result = await apiRequest(path, { ...init, token, schema });
    if (!result.ok) {
      console.error(`[event wizard] ${step} failed: ${result.status} ${result.message}`);
      const detail = result.status >= 500 || result.status === 0 ? "" : ` (${result.message})`;
      throw new StepError(`We couldn't save the ${step}${detail}. Your progress is kept as a draft; try again.`);
    }
    return result.data;
  }

  try {
    const { basics, venue, sections, sessions, tiers } = values;
    const zone = venue.timezone;
    const categories = await getCategories();
    const categoryIds = basics.categories
      .map((name) => categories.find((category) => category.name === name)?.id)
      .filter((id) => id !== undefined);

    const venueBody = {
      name: venue.name,
      type: venue.type,
      address: venue.address,
      city: venue.city,
      total_capacity: venue.capacity,
      timezone: zone,
    };

    // 1. The venue (reused for a draft) and its areas.
    let venueId: string;
    if (eventId) {
      const current = await apiRequest(`/organizer/events/${eventId}`, { token, schema: ManagedEventDetailApiSchema });
      if (!current.ok) throw new StepError("We couldn't open this draft. Refresh the page and try again.");
      const detail = current.data;
      venueId = detail.venue.id;
      await call(`/venues/${venueId}`, { method: "PUT", body: venueBody }, z.unknown(), "venue");
      // Tiers point at areas and sessions, so they go first.
      for (const tier of detail.tiers) await call(`/events/${eventId}/ticket-tiers/${tier.id}`, { method: "DELETE" }, z.unknown(), "old ticket tiers");
      for (const session of detail.sessions) await call(`/events/${eventId}/sessions/${session.id}`, { method: "DELETE" }, z.unknown(), "old sessions");
      for (const section of detail.layout?.sections ?? []) {
        await call(`/venues/${venueId}/sections/${section.id}`, { method: "DELETE" }, z.unknown(), "old areas");
      }
      await call(
        `/events/${eventId}`,
        { method: "PUT", body: { title: basics.title, description: basics.description, category_ids: categoryIds } },
        z.unknown(),
        "event details",
      );
    } else {
      venueId = (await call("/venues", { method: "POST", body: venueBody }, WithId, "venue")).id;
    }

    const sectionIds = new Map<string, string>();
    for (const section of sections) {
      const rows = Number(section.rows);
      const perRow = Number(section.seats_per_row);
      const capacity = section.is_seated ? rows * perRow : Number(section.capacity);
      const created = await call(
        `/venues/${venueId}/sections`,
        { method: "POST", body: { name: section.name, capacity, is_seated: section.is_seated } },
        WithId,
        `area "${section.name}"`,
      );
      sectionIds.set(section.key, created.id);
      if (section.is_seated) {
        await call(
          `/venues/${venueId}/sections/${created.id}/seats/grid`,
          { method: "POST", body: { rows, seats_per_row: perRow } },
          z.unknown(),
          `seats of "${section.name}"`,
        );
      }
    }

    // 2. The event itself.
    if (!eventId) {
      eventId = (
        await call(
          "/events",
          {
            method: "POST",
            body: {
              venue_id: venueId,
              title: basics.title,
              slug: slugFor(basics.title),
              description: basics.description,
              category_ids: categoryIds,
            },
          },
          WithId,
          "event",
        )
      ).id;
    }
    const id = eventId;

    // 3. Artwork and the permit (private document).
    if (poster || banner) {
      const images = new FormData();
      if (poster) images.set("poster", poster, poster.name);
      if (banner) images.set("banner", banner, banner.name);
      await call(`/events/${id}/images`, { method: "POST", form: images }, z.unknown(), "artwork");
    }
    if (permit) {
      const document = new FormData();
      document.set("file", permit, permit.name);
      await call(`/events/${id}/permit`, { method: "POST", form: document }, z.unknown(), "permit");
    }

    // 4. Sessions with gate hours (agreed: open 2 h before, close 1 h after the start) and their line-up.
    const sessionIds: string[] = [];
    for (const session of sessions) {
      const startAt = zonedIso(session.date, session.start, zone);
      const start = Date.parse(startAt);
      const created = await call(
        `/events/${id}/sessions`,
        {
          method: "POST",
          body: {
            session_name: session.name,
            start_at: startAt,
            end_at: zonedIso(session.date, session.end, zone),
            gate_open_at: new Date(start - GATE_OPENS_HOURS_BEFORE * HOUR).toISOString(),
            gate_close_at: new Date(start + GATE_CLOSES_HOURS_AFTER * HOUR).toISOString(),
          },
        },
        WithId,
        `session "${session.name}"`,
      );
      sessionIds.push(created.id);

      const names = session.lineup.split(",").map((name) => name.trim()).filter(Boolean);
      for (const [order, name] of names.entries()) {
        const artist = await call("/artists", { method: "POST", body: { name } }, WithId, `artist "${name}"`);
        await call(
          `/sessions/${created.id}/artists`,
          { method: "POST", body: { artist_id: artist.id, performance_order: order + 1 } },
          z.unknown(),
          `line-up of "${session.name}"`,
        );
      }
    }

    // 5. Tiers, each with the same quota in every session.
    for (const tier of tiers) {
      const sectionId = tier.section_key ? sectionIds.get(tier.section_key) : undefined;
      const seated = sections.find((section) => section.key === tier.section_key)?.is_seated ?? false;
      const created = await call(
        `/events/${id}/ticket-tiers`,
        {
          method: "POST",
          body: {
            name: tier.name,
            tier_type: tier.tier_type,
            price: tier.price,
            max_per_transaction: tier.max_per_transaction,
            is_seated: seated,
            allow_reentry: tier.allow_reentry,
            ...(sectionId ? { venue_section_id: sectionId } : {}),
            ...(tier.sale_start ? { sale_start_at: zonedIso(tier.sale_start.slice(0, 10), tier.sale_start.slice(11, 16), zone) } : {}),
            ...(tier.sale_end ? { sale_end_at: zonedIso(tier.sale_end.slice(0, 10), tier.sale_end.slice(11, 16), zone) } : {}),
          },
        },
        WithId,
        `tier "${tier.name}"`,
      );
      for (const sessionId of sessionIds) {
        await call(
          `/ticket-tiers/${created.id}/inventory`,
          { method: "POST", body: { event_session_id: sessionId, total_quota: tier.quota } },
          z.unknown(),
          `quota of "${tier.name}"`,
        );
      }
    }

    // 6. Submit for review.
    const submitted = await call(`/events/${id}/submit`, { method: "POST" }, z.object({ slug: z.string() }).partial(), "submission");
    revalidatePath("/organizer", "layout");
    return { ok: true, slug: submitted.slug ?? id };
  } catch (error) {
    if (error instanceof StepError) return { ok: false, error: error.message, eventId };
    console.error("[event wizard] unexpected failure", error);
    return { ok: false, error: "Something went wrong while saving. Your progress is kept as a draft; try again.", eventId };
  }
}
