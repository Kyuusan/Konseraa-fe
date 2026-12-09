import { notFound, redirect } from "next/navigation";
import { BookingSummaryCard } from "@/components/userComponent/payment/bookingSummaryCard";
import { loadPayment } from "@/components/userComponent/payment/loadPayment";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { InvoiceLink } from "@/components/userComponent/shared/invoiceLink";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";

type PageProps = { params: Promise<{ bookingCode: string }> };

export default async function Page({ params }: PageProps) {
  const { bookingCode } = await params;
  const data = await loadPayment(bookingCode);
  if (!data) notFound();

  const { order, event, session, tiers, booking, promo } = data;
  // Only a paid order has tickets to show.
  if (order.status !== "paid") redirect(`/payment/${encodeURIComponent(booking.booking_code)}`);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader
        eyebrow="Payment received"
        title="You're going to the show"
        description="Your e-tickets are ready. We've also emailed the booking confirmation."
      />
      <BookingSummaryCard event={event} session={session} tiers={tiers} booking={booking} promoCode={promo} />
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href="/tickets" hoverScale={1.02} className="h-12 rounded-full px-6 text-base font-semibold">View e-tickets</ButtonLink>
        <InvoiceLink bookingCode={booking.booking_code} label="Download invoice (PDF)" variant="outline" className="h-12 rounded-full px-6 text-base" />
      </div>
    </div>
  );
}
