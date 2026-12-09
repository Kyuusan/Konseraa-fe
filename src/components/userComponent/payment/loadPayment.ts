import "server-only";
import { getCatalogEvent } from "@/lib/api/catalog";
import { getOrder, toBooking, toPayment } from "@/lib/api/orders";
import type { PaymentMethod } from "@/types/booking";

/**
 * Everything the payment and success pages show for one order (GET /orders/{code})
 * with its event, session and tiers from the catalogue. Null when it is not found.
 */
export async function loadPayment(bookingCode: string) {
  const order = await getOrder(bookingCode);
  if (!order) return null;
  const data = await getCatalogEvent(order.event_slug);
  const sessionId = order.items[0]?.event_session_id;
  const session = data?.sessions.find((item) => item.id === sessionId);
  if (!data || !session) return null;

  const method: PaymentMethod | null = order.payment
    ? {
        id: order.payment.id,
        code: order.payment.method_code ?? "",
        name: order.payment.method_name,
        type: order.payment.method_type,
      }
    : null;

  return {
    order,
    event: data.event,
    session,
    tiers: data.tiers,
    booking: toBooking(order),
    payment: toPayment(order),
    method,
    promo: order.promo_code_id ? "Applied" : undefined,
  };
}
