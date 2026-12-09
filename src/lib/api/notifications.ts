import "server-only";
import { cache } from "react";
import { z } from "zod";
import { getAccessToken } from "@/lib/auth/session";
import type { AppNotification, NotificationType } from "@/types/notification";
import { apiRequest } from "./client";

/** models.Notification: GET /notifications (the signed-in user's in-app notifications). */
const NotificationApiSchema = z.object({
  id: z.uuid(),
  channel: z.string(),
  title: z.string().nullish(),
  body: z.string().nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
  read_at: z.iso.datetime({ offset: true }).nullish(),
  created_at: z.iso.datetime({ offset: true }),
});

/** metadata.type written by the backend triggers → the icon and the page it opens. */
const KINDS: Record<string, { type: NotificationType; link: string | null }> = {
  booking: { type: "booking", link: "/orders" },
  refund: { type: "booking", link: "/orders" },
  organizer_verification: { type: "organizer", link: "/organizer" },
  event_review: { type: "event", link: "/organizer/events" },
  event_reminder: { type: "event", link: "/tickets" },
  event_question: { type: "event", link: null },
};

const SLUG = /^[\w-]{1,120}$/;

/** Q&A notifications open the event's Q&A tab; the slug comes from the metadata. */
function linkFor(item: z.infer<typeof NotificationApiSchema>, fallback: string | null) {
  const slug = item.metadata?.event_slug;
  if (item.metadata?.type === "event_question" && typeof slug === "string" && SLUG.test(slug)) return `/events/${slug}?tab=qa`;
  return fallback;
}

function toNotification(item: z.infer<typeof NotificationApiSchema>): AppNotification {
  const kind = KINDS[String(item.metadata?.type ?? "")] ?? { type: "system", link: null };
  return {
    id: item.id,
    type: kind.type,
    title: item.title ?? "Konsera",
    body: item.body ?? "",
    link: linkFor(item, kind.link),
    is_read: Boolean(item.read_at),
    created_at: item.created_at,
  };
}

/** In-app notifications only, newest first. Cached per render (headbar badge + page). */
export const getNotifications = cache(async (): Promise<AppNotification[]> => {
  const token = await getAccessToken();
  if (!token) return [];
  const result = await apiRequest("/notifications", { token, schema: NotificationApiSchema.array().nullable() });
  if (!result.ok) return [];
  return (result.data ?? [])
    .filter((item) => item.channel === "in_app")
    .map(toNotification)
    .toSorted((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
});

export async function getUnreadCount() {
  return (await getNotifications()).filter((item) => !item.is_read).length;
}
