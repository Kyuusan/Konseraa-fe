import { redirect } from "next/navigation";
import { param } from "@/components/userComponent/checkout/checkoutParams";
import { CheckoutView } from "@/components/userComponent/checkout/checkoutView";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getCatalogEvent } from "@/lib/api/catalog";
import { getOrder, getPaymentConfig, isAwaitingMethod, toBooking } from "@/lib/api/orders";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const empty = (
  <div className="space-y-8">
    <PageHeader eyebrow="Checkout" title="Nothing to check out" />
    <EmptyState
      title="Your cart is empty"
      description="Choose tickets for an event to start checking out."
      action={
        <ButtonLink href="/events" hoverScale={1} className="rounded-full">
          Browse events
        </ButtonLink>
      }
    />
  </div>
);

export default async function Page({ searchParams }: PageProps) {
  const code = param(await searchParams, "booking");
  const order = code ? await getOrder(code) : null;
  if (!order) return empty;
  // A new booking is pending or awaiting_payment with no payment yet. Once a payment
  // started (or the order closed), the payment page shows its details and status.
  if (!isAwaitingMethod(order)) redirect(`/payment/${encodeURIComponent(order.booking_code)}`);

  const [data, config] = await Promise.all([getCatalogEvent(order.event_slug), getPaymentConfig()]);
  const sessionId = order.items[0]?.event_session_id;
  const session = data?.sessions.find((item) => item.id === sessionId);
  if (!data || !session) return empty;

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Checkout" title="Review and pay" />
      <CheckoutView
        event={data.event}
        session={session}
        tiers={data.tiers}
        initialBooking={toBooking(order)}
        promoApplied={Boolean(order.promo_code_id)}
        snap={config ? { clientKey: config.client_key, scriptUrl: config.snap_script_url } : null}
      />
    </div>
  );
}
