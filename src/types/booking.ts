import { z } from "zod";
import { OrderRefundSchema } from "./refund";

// Carts, bookings, payments and orders (konsera-backend models/checkout_model.go,
// order_model.go). Every amount is computed by the backend.

const IsoDateTime = z.iso.datetime({ offset: true });

/** Not in spec (GET /carts has no schema): mirrors the carts table and its held_until. */
export const CartItemSchema = z.object({
  id: z.uuid(),
  ticket_tier_id: z.uuid(),
  event_session_id: z.uuid(),
  quantity: z.int().positive(),
  unit_price: z.number().nonnegative(),
  line_total: z.number().nonnegative(),
  held_until: IsoDateTime,
});
export type CartItem = z.infer<typeof CartItemSchema>;

/** Body of POST /carts (seat_id left out: the seat map is not built yet). */
export const AddCartItemSchema = CartItemSchema.pick({
  ticket_tier_id: true,
  event_session_id: true,
  quantity: true,
});
export type AddCartItem = z.infer<typeof AddCartItemSchema>;

export const BOOKING_STATUSES = ["pending", "awaiting_payment", "paid", "expired", "cancelled", "refunded", "partially_refunded"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BookingItemSchema = z.object({
  /** A line is one tier for one session: "{tier}:{session}". */
  id: z.string(),
  ticket_tier_id: z.uuid(),
  quantity: z.int().positive(),
  unit_price: z.number().nonnegative(),
  line_total: z.number().nonnegative(),
});
export type BookingItem = z.infer<typeof BookingItemSchema>;

export const BookingSchema = z.object({
  id: z.uuid(),
  booking_code: z.string(),
  status: z.enum(BOOKING_STATUSES),
  subtotal_amount: z.number().nonnegative(),
  discount_amount: z.number().nonnegative(),
  platform_fee_amount: z.number().nonnegative(),
  total_amount: z.number().nonnegative(),
  hold_expires_at: IsoDateTime,
  items: z.array(BookingItemSchema),
});
export type Booking = z.infer<typeof BookingSchema>;

export const PAYMENT_METHOD_TYPES = [
  "virtual_account",
  "ewallet",
  "credit_card",
  "qris",
  "paylater",
  /** Midtrans Snap: the buyer picks the channel on Midtrans' page; the real channel replaces it once paid. */
  "snap",
] as const;
export type PaymentMethodType = (typeof PAYMENT_METHOD_TYPES)[number];

/** Not in spec: mirrors the payment_methods table used by POST /bookings/{id}/pay. */
export const PaymentMethodSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(PAYMENT_METHOD_TYPES),
});
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PAYMENT_STATUSES = ["pending", "processing", "success", "failed", "expired", "refunded", "partially_refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PaymentSchema = z.object({
  id: z.uuid(),
  booking_id: z.uuid(),
  amount: z.number().nonnegative(),
  status: z.enum(PAYMENT_STATUSES),
  /** Gateway page: the Midtrans Snap page, or an e-wallet app link (older Core API payments). */
  payment_url: z.string().nullable(),
  expires_at: IsoDateTime,
  /** Not in spec: PRD §5.4 says pay returns "payment_url / VA number / QRIS code". */
  va_number: z.string().nullable(),
  qr_string: z.string().nullable(),
});
export type Payment = z.infer<typeof PaymentSchema>;

/**
 * Not in spec beyond Booking: one row of GET /users/me/bookings as the order
 * history needs it (event, session and payment details joined in).
 */
export const UserOrderSchema = BookingSchema.extend({
  event_slug: z.string(),
  event_title: z.string(),
  poster_url: z.string(),
  session_name: z.string(),
  session_start_at: IsoDateTime,
  venue_name: z.string(),
  venue_timezone: z.string(),
  ticket_count: z.int().nonnegative(),
  payment_method_name: z.string().nullable(),
  created_at: IsoDateTime,
  paid_at: IsoDateTime.nullable(),
  /** Deadline of the open payment, for awaiting_payment orders. */
  payment_expires_at: IsoDateTime.nullable(),
  refunded_amount: z.number().nonnegative().nullable(),
  /** Not in spec: refund state for paid orders (null otherwise). */
  refund: OrderRefundSchema.nullable(),
});
export type UserOrder = z.infer<typeof UserOrderSchema>;
