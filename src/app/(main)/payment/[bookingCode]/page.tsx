import { notFound, redirect } from "next/navigation";
import { BookingSummaryCard } from "@/components/userComponent/payment/bookingSummaryCard";
import { loadPayment } from "@/components/userComponent/payment/loadPayment";
import { PaymentInstructions } from "@/components/userComponent/payment/paymentInstructions";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getPaymentConfig, isAwaitingMethod } from "@/lib/api/orders";

type PageProps = { params: Promise<{ bookingCode: string }> };

export default async function Page({ params }: PageProps) {
  const { bookingCode } = await params;
  const [data, config] = await Promise.all([loadPayment(bookingCode), getPaymentConfig()]);
  if (!data) notFound();

  const { order, event, session, tiers, booking, method, payment, promo } = data;
  const code = encodeURIComponent(booking.booking_code);
  if (order.status === "paid") redirect(`/payment/${code}/success`);
  // No payment yet: the method is chosen on the checkout page.
  if (isAwaitingMethod(order)) redirect(`/checkout?booking=${code}`);
  const retryHref = `/events/${event.slug}/tickets?session=${session.id}`;

  const summary = (
    <aside aria-label="Booking summary">
      <BookingSummaryCard event={event} session={session} tiers={tiers} booking={booking} promoCode={promo} />
    </aside>
  );

  if (!payment || !method || order.status !== "awaiting_payment") {
    return (
      <div className="space-y-8">
        <PageHeader eyebrow="Payment" title={`Order ${booking.booking_code}`} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <EmptyState
            title={order.status === "expired" ? "This order has expired" : "This order can no longer be paid"}
            description="The tickets held for it were released."
            action={
              <ButtonLink href={retryHref} className="rounded-full">
                Choose tickets again
              </ButtonLink>
            }
          />
          {summary}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Payment" title={method.type === "snap" ? "Complete your payment" : `Pay with ${method.name}`} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PaymentInstructions
          bookingCode={booking.booking_code}
          payment={payment}
          method={method}
          retryHref={retryHref}
          successHref={`/payment/${code}/success`}
          snap={config ? { clientKey: config.client_key, scriptUrl: config.snap_script_url } : null}
        />
        {summary}
      </div>
    </div>
  );
}
