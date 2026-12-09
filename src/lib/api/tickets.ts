import "server-only";
import { cache } from "react";
import { getAccessToken } from "@/lib/auth/session";
import { TicketQrSchema, TicketSchema } from "@/types/ticket";
import { apiRequest } from "./client";

/** GET /tickets: the signed-in user's tickets, all statuses. Cached per render. */
export const getTickets = cache(async () => {
  const token = await getAccessToken();
  if (!token) return [];
  const result = await apiRequest("/tickets", { token, schema: TicketSchema.array().nullable() });
  return result.ok ? (result.data ?? []) : [];
});

export async function getTicket(id: string) {
  const token = await getAccessToken();
  if (!token) return null;
  const result = await apiRequest(`/tickets/${encodeURIComponent(id)}`, { token, schema: TicketSchema });
  return result.ok ? result.data : null;
}

/** GET /tickets/{id}/qr: the current rotating payload. */
export async function getTicketQr(id: string) {
  const token = await getAccessToken();
  if (!token) return null;
  const result = await apiRequest(`/tickets/${encodeURIComponent(id)}/qr`, { token, schema: TicketQrSchema });
  return result.ok ? result.data : null;
}

/**
 * Whether the signed-in user may review this event: a ticket of theirs was checked
 * in (agreed rule). The backend checks again, including that every session ended.
 */
export async function getReviewableBooking(eventId: string) {
  const tickets = (await getTickets()).filter((ticket) => ticket.event_id === eventId);
  if (tickets.length === 0) return null;
  const used = tickets.find((ticket) => ticket.status === "checked_in");
  const now = Date.now();
  const eventEnded =
    tickets.some((ticket) => ticket.event_status === "completed") ||
    tickets.every((ticket) => Date.parse(ticket.session_end_at) < now);
  return { bookingId: eventEnded ? used?.booking_id : undefined, eventEnded };
}
