import { z } from "zod";

export const TICKET_STATUSES = [
  "issued",
  "transferred",
  "checked_in",
  "expired",
  "cancelled",
  "void",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

const IsoDateTime = z.iso.datetime({ offset: true });

/** models.TicketView: a ticket as the e-ticket screen shows it (GET /tickets, /tickets/{id}). */
export const TicketSchema = z.object({
  id: z.uuid(),
  ticket_code: z.string(),
  status: z.enum(TICKET_STATUSES),
  booking_id: z.uuid(),
  booking_code: z.string(),
  event_id: z.uuid(),
  event_slug: z.string(),
  event_title: z.string(),
  event_status: z.string(),
  session_name: z
    .string()
    .nullable()
    .transform((value) => value ?? "Main show"),
  session_start_at: IsoDateTime,
  session_end_at: IsoDateTime,
  tier_name: z.string(),
  /** null for standing areas. */
  seat_label: z.string().nullable(),
  venue_name: z.string(),
  venue_city: z.string(),
  /** IANA zone of the venue. */
  venue_timezone: z.string(),
  holder_name: z.string(),
  /** Shown in the e-ticket watermark (PRD §7.1): a hash of the holder. */
  watermark_hash: z.string(),
  /** Transfers close 1 day before the show (worked out by the backend). */
  transfer_locked: z.boolean(),
  /** A refund request on the order is open: the ticket waits. */
  on_hold: z.boolean(),
  checked_in_at: IsoDateTime.nullable(),
});
export type Ticket = z.infer<typeof TicketSchema>;

/** models.TicketQR: the rotating QR payload and when to fetch the next one. */
export const TicketQrSchema = z.object({
  token: z.string(),
  expires_at: IsoDateTime,
  refresh_at: IsoDateTime,
});
export type TicketQr = z.infer<typeof TicketQrSchema>;

/** Body of POST /tickets/{id}/transfers. */
export const TicketTransferSchema = z.object({
  to_email: z.email("Enter the email of the person you're sending it to."),
});
export type TicketTransfer = z.infer<typeof TicketTransferSchema>;
