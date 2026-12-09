"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getOrder, toBooking } from "@/lib/api/orders";
import { getAccessToken } from "@/lib/auth/session";
import { MAX_TICKETS_PER_TRANSACTION } from "@/lib/constants";
import { AddCartItemSchema, type Booking, type BookingStatus } from "@/types/booking";

// The buyer's path through konsera-backend: hold tickets in the cart (POST
// /checkout/carts), turn them into a booking with server-computed totals (POST
// /checkout/bookings, 1-hour hold), apply a promo, then pay on Midtrans Snap.

const SIGNED_OUT = { ok: false, error: "Your session ended. Sign in again." } as const;
const WithId = z.object({ id: z.uuid() });
const BookingApiSchema = z.object({ id: z.uuid(), booking_code: z.string() });

const serverSide = (result: { status: number; message: string }) => result.status === 0 || result.status === 429 || result.status >= 500;

const HOLD_ERRORS: [RegExp, string][] = [
  [/inventory is not available|not enough|sold out/i, "Some of these tickets just sold out. Pick again."],
  [/too many tickets/i, `Up to ${MAX_TICKETS_PER_TRANSACTION} tickets per order.`],
  [/not on sale|sale/i, "These tickets are not on sale right now."],
];

export type HoldResult = { ok: true; bookingCode: string } | { ok: false; error: string };

/**
 * Holds the picked tickets and opens the booking. Carts left from an earlier,
 * unfinished checkout are cleared first, so the booking holds only this pick.
 */
export async function holdTicketsAction(eventId: string, items: z.input<typeof AddCartItemSchema>[]): Promise<HoldResult> {
  const parsed = z.array(AddCartItemSchema).min(1).safeParse(items);
  if (!z.uuid().safeParse(eventId).success || !parsed.success) return { ok: false, error: "Pick at least one ticket." };
  if (parsed.data.reduce((sum, item) => sum + item.quantity, 0) > MAX_TICKETS_PER_TRANSACTION) {
    return { ok: false, error: `Up to ${MAX_TICKETS_PER_TRANSACTION} tickets per order.` };
  }
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const existing = await apiRequest("/checkout/carts", { token, schema: WithId.array().nullable() });
  for (const cart of existing.ok ? (existing.data ?? []) : []) {
    await apiRequest(`/checkout/carts/${cart.id}`, { method: "DELETE", token, schema: z.unknown() });
  }

  for (const item of parsed.data) {
    const held = await apiRequest("/checkout/carts", { method: "POST", token, body: item, schema: z.unknown() });
    if (!held.ok) {
      if (serverSide(held)) return { ok: false, error: held.message };
      const match = HOLD_ERRORS.find(([pattern]) => pattern.test(held.message));
      return { ok: false, error: match?.[1] ?? "We couldn't hold these tickets. Try again." };
    }
  }

  const booking = await apiRequest("/checkout/bookings", {
    method: "POST",
    token,
    body: { event_id: eventId },
    schema: BookingApiSchema,
  });
  if (!booking.ok) {
    if (serverSide(booking)) return { ok: false, error: booking.message };
    const match = HOLD_ERRORS.find(([pattern]) => pattern.test(booking.message));
    return { ok: false, error: match?.[1] ?? "We couldn't start your order. Try again." };
  }
  return { ok: true, bookingCode: booking.data.booking_code };
}

export type PromoResult = { ok: true; booking: Booking } | { ok: false; error: string };

/** POST /checkout/bookings/{id}/promo, then the booking again for its new totals. */
export async function applyPromoAction(bookingId: string, code: string): Promise<PromoResult> {
  const promo = code.trim().toUpperCase();
  if (!z.uuid().safeParse(bookingId).success || !/^[A-Z0-9]{1,50}$/.test(promo)) {
    return { ok: false, error: "Enter a valid promo code." };
  }
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const applied = await apiRequest(`/checkout/bookings/${bookingId}/promo`, {
    method: "POST",
    token,
    body: { code: promo },
    schema: z.unknown(),
  });
  if (!applied.ok) {
    if (serverSide(applied)) return { ok: false, error: applied.message };
    const known: [RegExp, string][] = [
      [/not valid for this event/i, "This code isn't valid for this event."],
      [/not valid/i, "This code doesn't exist or isn't active right now."],
      [/used up/i, "This code has reached its limit."],
      [/already applied/i, "A promo code is already applied to this order."],
      [/after payment has started/i, "Promo codes can't be added once payment has started."],
    ];
    const match = known.find(([pattern]) => pattern.test(applied.message));
    return { ok: false, error: match?.[1] ?? "This code can't be used on this order." };
  }
  const order = await getOrder(bookingId);
  if (!order) return { ok: false, error: "The code was applied. Refresh the page to see the new total." };
  return { ok: true, booking: toBooking(order) };
}

export type PayResult = { ok: true } | { ok: false; error: string };
/** paymentUrl is the Midtrans Snap page; null when the order was free and is already paid. */
export type StartPaymentResult = { ok: true; paymentUrl: string | null } | { ok: false; error: string };

const StartedPaymentSchema = z.object({ status: z.string(), action_url: z.string().nullable() });

/** POST /checkout/bookings/{id}/pay without a method: Midtrans Snap (free orders are confirmed at once). */
export async function payAction(bookingId: string): Promise<StartPaymentResult> {
  if (!z.uuid().safeParse(bookingId).success) return { ok: false, error: "Refresh the page and try again." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const paid = await apiRequest(`/checkout/bookings/${bookingId}/pay`, {
    method: "POST",
    token,
    body: {},
    schema: StartedPaymentSchema,
  });
  if (!paid.ok) {
    if (/not configured/i.test(paid.message) || paid.status >= 500) {
      return { ok: false, error: "Online payment isn't available right now. Try again later." };
    }
    if (paid.status === 0 || paid.status === 429) return { ok: false, error: paid.message };
    if (/can no longer be paid/i.test(paid.message)) return { ok: false, error: "This order expired. Pick your tickets again." };
    return { ok: false, error: "We couldn't start the payment. Try again." };
  }
  revalidatePath("/orders");
  return { ok: true, paymentUrl: paid.data.status === "success" ? null : paid.data.action_url };
}

/** DELETE /checkout/bookings/{id}: cancel an unpaid order and release its tickets. */
export async function cancelOrderAction(bookingKey: string): Promise<PayResult> {
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;
  const order = await getOrder(bookingKey);
  if (!order) return { ok: false, error: "This order no longer exists." };

  const result = await apiRequest(`/checkout/bookings/${order.id}`, { method: "DELETE", token, schema: z.unknown() });
  if (!result.ok) {
    if (serverSide(result)) return { ok: false, error: result.message };
    return { ok: false, error: "Only unpaid orders can be cancelled." };
  }
  revalidatePath("/orders");
  return { ok: true };
}

/**
 * The order's current state, for the payment page's 5-second check. An unpaid
 * order is first checked with Midtrans (POST /checkout/bookings/{id}/payment-status),
 * because the webhook cannot reach a local backend.
 */
export async function orderStatusAction(bookingCode: string): Promise<BookingStatus | null> {
  const order = await getOrder(bookingCode);
  if (!order || order.status !== "awaiting_payment") return order?.status ?? null;
  const token = await getAccessToken();
  if (!token) return order.status;
  await apiRequest(`/checkout/bookings/${order.id}/payment-status`, { method: "POST", token, schema: z.unknown() });
  return (await getOrder(bookingCode))?.status ?? order.status;
}
