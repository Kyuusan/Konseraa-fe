import "server-only";
import { z } from "zod";
import { getAccessToken } from "@/lib/auth/session";
import { BOOKING_STATUSES, type Booking, PAYMENT_METHOD_TYPES, PAYMENT_STATUSES, type Payment, type UserOrder } from "@/types/booking";
import { REFUND_REQUEST_STATUSES } from "@/types/refund";
import { apiRequest } from "./client";
import { ARTWORK_PLACEHOLDER } from "./events";

// konsera-backend models/order_model.go: an order as the buyer sees it, with its
// lines, latest payment and refund state. Every amount comes from the backend.

const IsoDateTime = z.iso.datetime({ offset: true });

const OrderPaymentSchema = z.object({
  id: z.uuid(),
  method_name: z.string(),
  method_type: z.enum(PAYMENT_METHOD_TYPES),
  method_code: z.string().nullable(),
  status: z.enum(PAYMENT_STATUSES),
  amount: z.number(),
  va_number: z.string().nullable(),
  qr_string: z.string().nullable(),
  action_url: z.string().nullable(),
  expires_at: IsoDateTime.nullable(),
  paid_at: IsoDateTime.nullable(),
});

const OrderRefundApiSchema = z.object({
  eligible: z.boolean(),
  blocked_reason: z.string().nullable(),
  deadline: IsoDateTime.nullable(),
  amount: z.number(),
  request: z
    .object({
      id: z.uuid(),
      status: z.enum(REFUND_REQUEST_STATUSES),
      reason: z.string().nullable(),
      note: z.string().nullable(),
      rejection_reason: z.string().nullable(),
      created_at: IsoDateTime,
      decided_at: IsoDateTime.nullable(),
    })
    .nullable(),
});

/** models.OrderView. */
export const OrderViewSchema = z.object({
  id: z.uuid(),
  booking_code: z.string(),
  event_id: z.uuid(),
  status: z.enum(BOOKING_STATUSES),
  subtotal_amount: z.number(),
  discount_amount: z.number(),
  platform_fee_amount: z.number(),
  total_amount: z.number(),
  promo_code_id: z.uuid().nullish(),
  hold_expires_at: IsoDateTime.nullish(),
  paid_at: IsoDateTime.nullish(),
  created_at: IsoDateTime,
  event_slug: z.string(),
  event_title: z.string(),
  poster_url: z.string().nullable(),
  venue_name: z.string(),
  venue_city: z.string(),
  venue_timezone: z.string(),
  session_name: z.string().nullable(),
  session_start_at: IsoDateTime.nullable(),
  ticket_count: z.int(),
  refunded_amount: z.number(),
  items: z
    .array(
      z.object({
        ticket_tier_id: z.uuid(),
        tier_name: z.string(),
        tier_type: z.string(),
        event_session_id: z.uuid(),
        session_name: z.string().nullable(),
        quantity: z.int(),
        unit_price: z.number(),
        line_total: z.number(),
      }),
    )
    .nullable()
    .transform((value) => value ?? []),
  payment: OrderPaymentSchema.nullable(),
  refund: OrderRefundApiSchema.nullable(),
});
export type OrderView = z.infer<typeof OrderViewSchema>;

/** Open and not paid yet, with no payment started: the buyer still picks a method at checkout. */
export const isAwaitingMethod = (order: OrderView) =>
  (order.status === "pending" || order.status === "awaiting_payment") && order.payment === null;

export function toBooking(order: OrderView): Booking {
  return {
    id: order.id,
    booking_code: order.booking_code,
    status: order.status,
    subtotal_amount: order.subtotal_amount,
    discount_amount: order.discount_amount,
    platform_fee_amount: order.platform_fee_amount,
    total_amount: order.total_amount,
    hold_expires_at: order.hold_expires_at ?? order.created_at,
    items: order.items.map((item) => ({
      id: `${item.ticket_tier_id}:${item.event_session_id}`,
      ticket_tier_id: item.ticket_tier_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
      line_total: item.line_total,
    })),
  };
}

export function toPayment(order: OrderView): Payment | null {
  const payment = order.payment;
  if (!payment) return null;
  return {
    id: payment.id,
    booking_id: order.id,
    amount: payment.amount,
    status: payment.status,
    payment_url: payment.action_url,
    expires_at: payment.expires_at ?? order.hold_expires_at ?? order.created_at,
    va_number: payment.va_number,
    qr_string: payment.qr_string,
  };
}

export function toUserOrder(order: OrderView): UserOrder {
  const open = order.payment && (order.payment.status === "pending" || order.payment.status === "processing");
  return {
    ...toBooking(order),
    event_slug: order.event_slug,
    event_title: order.event_title,
    poster_url: order.poster_url || ARTWORK_PLACEHOLDER,
    session_name: order.session_name ?? "Main show",
    session_start_at: order.session_start_at ?? order.created_at,
    venue_name: order.venue_name,
    venue_timezone: order.venue_timezone,
    ticket_count: order.ticket_count,
    payment_method_name: order.payment?.method_name ?? null,
    created_at: order.created_at,
    paid_at: order.paid_at ?? null,
    payment_expires_at: open ? (order.payment?.expires_at ?? order.hold_expires_at ?? null) : null,
    refunded_amount: order.refunded_amount > 0 ? order.refunded_amount : null,
    refund: order.refund
      ? {
          eligible: order.refund.eligible,
          blocked_reason: order.refund.blocked_reason,
          deadline: order.refund.deadline,
          amount: order.refund.amount,
          request: order.refund.request
            ? {
                status: order.refund.request.status,
                created_at: order.refund.request.created_at,
                rejection_reason: order.refund.request.rejection_reason,
              }
            : null,
        }
      : null,
  };
}

/** GET /orders: the signed-in user's orders, newest first. */
export async function getOrders() {
  const token = await getAccessToken();
  if (!token) return [];
  const result = await apiRequest("/orders", { token, schema: OrderViewSchema.array().nullable() });
  return result.ok ? (result.data ?? []) : [];
}

/** GET /orders/{key}: one order by booking code or id. */
export async function getOrder(key: string) {
  const token = await getAccessToken();
  if (!token) return null;
  const result = await apiRequest(`/orders/${encodeURIComponent(key)}`, { token, schema: OrderViewSchema });
  return result.ok ? result.data : null;
}

/** GET /checkout/payment-config: client_key is "" when no valid Midtrans client key is set (the Snap page is used then). */
const PaymentConfigSchema = z.object({ client_key: z.string(), snap_script_url: z.url() });
export type PaymentConfig = z.infer<typeof PaymentConfigSchema>;

export async function getPaymentConfig(): Promise<PaymentConfig | null> {
  const token = await getAccessToken();
  if (!token) return null;
  const result = await apiRequest("/checkout/payment-config", { token, schema: PaymentConfigSchema });
  return result.ok ? result.data : null;
}
