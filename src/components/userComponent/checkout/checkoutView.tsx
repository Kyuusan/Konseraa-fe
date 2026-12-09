"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { applyPromoAction, payAction } from "@/app/(main)/checkout/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { useRemaining } from "@/hooks/use-now";
import { formatDate, formatPrice, formatTime } from "@/lib/format";
import type { Booking } from "@/types/booking";
import type { ConcertEvent, EventSession, TicketTier } from "@/types/event";
import { openSnap, type SnapConfig } from "../payment/snap";
import { Countdown } from "../shared/countdown";
import { EmptyState } from "../shared/emptyState";
import { Perforation } from "../shared/perforation";
import { TicketCard } from "../shared/ticketCard";
import { CostSummary } from "./costSummary";
import { OrderItems } from "./orderItems";
import { PromoCodeField } from "./promoCodeField";

interface CheckoutViewProps {
  event: ConcertEvent;
  session: EventSession;
  tiers: TicketTier[];
  /** The booking POST /checkout/bookings opened: totals are the backend's. */
  initialBooking: Booking;
  /** A promo was applied before this page loaded. */
  promoApplied: boolean;
  /** Snap popup settings; null opens the Snap page instead. */
  snap: SnapConfig | null;
}

export function CheckoutView({ event, session, tiers, initialBooking, promoApplied, snap }: CheckoutViewProps) {
  const router = useRouter();
  const [booking, setBooking] = useState(initialBooking);
  const [promo, setPromo] = useState<string | undefined>(promoApplied ? "Applied" : undefined);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string>();
  const [applying, startApplying] = useTransition();
  const [paying, startPaying] = useTransition();
  const remaining = useRemaining(booking.hold_expires_at);
  const timeZone = event.venue.timezone;
  const free = booking.total_amount === 0;

  if (remaining === 0) {
    return (
      <EmptyState
        title="Your hold has expired"
        description="The tickets were released so other fans can buy them. Pick your tickets again to continue."
        action={
          <Button asChild hoverScale={1} className="rounded-full">
            <Link href={`/events/${event.slug}/tickets?session=${session.id}`}>Choose tickets again</Link>
          </Button>
        }
      />
    );
  }

  function applyPromo(code: string | undefined) {
    if (!code || promo) return;
    setPromoError(null);
    startApplying(async () => {
      const answer = await applyPromoAction(booking.id, code);
      if (answer.ok) {
        setBooking(answer.booking);
        setPromo(code.toUpperCase());
      } else {
        setPromoError(answer.error);
      }
    });
  }

  function pay() {
    setPayError(undefined);
    startPaying(async () => {
      const answer = await payAction(booking.id);
      if (!answer.ok) {
        setPayError(answer.error);
        return;
      }
      const paymentPage = `/payment/${encodeURIComponent(booking.booking_code)}`;
      // Free orders are paid already; the payment page sends them on to the success page.
      if (!answer.paymentUrl) router.push(paymentPage);
      else await openSnap(answer.paymentUrl, snap, () => router.push(paymentPage));
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-8">
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg-surface px-5 py-4 text-sm">
          <span className="text-text-muted">Your tickets are held for</span>
          <Countdown until={booking.hold_expires_at} />
        </p>

        <section aria-labelledby="items-heading" className="space-y-4">
          <h2 id="items-heading" className="font-heading text-xl font-semibold">
            Tickets
          </h2>
          <div className="rounded-[20px] bg-bg-surface p-5">
            <OrderItems items={booking.items} tiers={tiers} />
          </div>
        </section>

        {!free && (
          <section aria-labelledby="payment-heading" className="space-y-4">
            <h2 id="payment-heading" className="font-heading text-xl font-semibold">
              Payment
            </h2>
            <p className="rounded-[20px] bg-bg-surface p-5 text-sm text-text-primary/80">
              You choose how to pay (virtual account, QRIS, e-wallet and more) in the secure Midtrans window that opens when you continue.
              Your tickets are issued as soon as the payment is confirmed.
            </p>
          </section>
        )}
      </div>

      <aside aria-label="Order summary">
        <TicketCard className="lg:sticky lg:top-28">
          <div className="space-y-1 p-5">
            <p className="text-xs font-semibold tracking-widest text-text-muted uppercase">Order summary</p>
            <p className="font-heading text-lg leading-tight font-semibold">{event.title}</p>
            <p className="text-sm text-text-muted">
              {session.session_name} · {formatDate(session.start_at, timeZone)} · {formatTime(session.start_at, timeZone)}
            </p>
          </div>
          <Perforation />
          <div className="space-y-5 p-5">
            {!free && <PromoCodeField applied={promo} error={promoError} onApply={applyPromo} />}
            {applying && <p className="text-xs text-text-muted">Checking the code…</p>}
            <CostSummary booking={booking} promoCode={promo} />
            {payError && (
              <p role="alert" className="text-sm text-danger">
                {payError}
              </p>
            )}
            <Button onClick={pay} disabled={paying} hoverScale={1.02} className="h-12 w-full rounded-full text-base font-semibold">
              {paying ? "Starting payment…" : free ? "Get free tickets" : `Pay ${formatPrice(booking.total_amount)}`}
            </Button>
          </div>
        </TicketCard>
      </aside>
    </div>
  );
}
