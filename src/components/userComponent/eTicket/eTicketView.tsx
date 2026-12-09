"use client";

import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import { ticketQrAction } from "@/app/(main)/tickets/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Progress } from "@/components/animate-ui/components/radix/progress";
import { useNow } from "@/hooks/use-now";
import { QR_REFRESH_SECONDS, TRANSFER_LOCK_HOURS } from "@/lib/constants";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import type { Ticket, TicketQr } from "@/types/ticket";
import { Perforation } from "../shared/perforation";
import { StatusBadge } from "../shared/statusBadge";
import { ButtonLink } from "../shared/buttonLink";
import { TicketCard } from "../shared/ticketCard";
import { TransferDialog } from "./transferDialog";


function Watermark({ text }: { text: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <div className="absolute -inset-1/2 flex -rotate-12 flex-col justify-center gap-6">
        {Array.from({ length: 14 }, (_, row) => (
          <p key={row} className="text-xs font-semibold whitespace-nowrap text-text-primary/6">
            {Array.from({ length: 6 }, () => text).join("   ·   ")}
          </p>
        ))}
      </div>
    </div>
  );
}

interface ETicketViewProps {
  ticket: Ticket;
  /** The first QR payload, read with the page; later ones come from the backend as each expires. */
  initialQr: TicketQr | null;
  ownerEmail: string;
}

export function ETicketView({ ticket, initialQr, ownerEmail }: ETicketViewProps) {
  const now = useNow();
  // Set after a transfer in this visit, before the page reloads the ticket.
  const [transferredTo, setTransferredTo] = useState<string | null>(null);
  const [qr, setQr] = useState(initialQr);
  const status = transferredTo ? "transferred" : ticket.status;
  const timeZone = ticket.venue_timezone;
  const usable = status === "issued" && !ticket.on_hold;
  const secondsLeft = qr && now !== null ? Math.max(0, Math.ceil((Date.parse(qr.refresh_at) - now) / 1000)) : 0;
  const elapsed = QR_REFRESH_SECONDS - Math.min(secondsLeft, QR_REFRESH_SECONDS);
  const transferLocked = ticket.transfer_locked;

  // Fetch the next payload when this one is due; retry in a few seconds if it fails.
  useEffect(() => {
    if (!usable) return;
    const due = qr ? Math.max(Date.parse(qr.refresh_at) - Date.now(), 0) : 0;
    const timer = setTimeout(async () => {
      const next = await ticketQrAction(ticket.id);
      setQr((current) => next ?? (current ? { ...current, refresh_at: new Date(Date.now() + 5000).toISOString() } : null));
    }, due);
    return () => clearTimeout(timer);
  }, [qr, usable, ticket.id]);

  return (
    <TicketCard className="mx-auto max-w-md">
      <div className="space-y-1 p-6">
        <p className="text-xs font-semibold tracking-widest text-text-muted uppercase">
          {formatDate(ticket.session_start_at, timeZone)} · {formatTime(ticket.session_start_at, timeZone)}
        </p>
        <h2 className="font-heading text-2xl leading-tight font-bold">{ticket.event_title}</h2>
        <p className="text-sm text-text-muted">
          {ticket.session_name} · {ticket.venue_name}
        </p>
      </div>

      <Perforation />

      <div className="relative p-6">
        {/* Watermark sits behind the QR box, never on top of it (rules §9.6). */}
        {now !== null && (
          <Watermark
            text={`${ticket.holder_name} · ${ticket.watermark_hash.slice(0, 8)} · ${formatDateTime(new Date(now).toISOString(), timeZone)}`}
          />
        )}
        {usable ? (
          <div className="relative flex flex-col items-center gap-4">
            <div className="rounded-2xl bg-text-primary p-5 text-bg-base">
              {qr ? (
                <QRCode value={qr.token} size={220} fgColor="currentColor" bgColor="transparent" />
              ) : (
                <p className="flex size-55 items-center justify-center text-center text-sm">Loading the code…</p>
              )}
            </div>
            <div className="w-full max-w-60 space-y-2 text-center">
              <Progress value={(elapsed / QR_REFRESH_SECONDS) * 100} className="h-1" />
              <p className="text-xs text-text-muted" aria-live="off">
                Code refreshes in {secondsLeft}s · screenshots won&apos;t work at the gate
              </p>
            </div>
          </div>
        ) : (
          <p className="relative py-10 text-center text-sm text-text-muted">
            {status === "issued" && ticket.on_hold ? (
              "On hold while your refund request is reviewed. The code comes back if it is rejected."
            ) : transferredTo ? (
              <>
                Sent to <span className="font-semibold text-text-primary">{transferredTo}</span>. It is in their account now,
                and this QR code no longer works.
              </>
            ) : status === "checked_in" ? (
              <span className="flex flex-col items-center gap-4">
                This ticket has been used to enter.
                <ButtonLink href={`/events/${ticket.event_slug}?tab=reviews`} variant="outline" className="rounded-full">
                  Rate this show
                </ButtonLink>
              </span>
            ) : status === "transferred" ? (
              "You transferred this ticket to someone else."
            ) : (
              "This ticket can no longer be used."
            )}
          </p>
        )}
      </div>

      <Perforation />

      <dl className="grid grid-cols-2 gap-4 p-6 text-sm">
        <div>
          <dt className="text-xs font-semibold tracking-widest text-text-muted uppercase">Tier</dt>
          <dd className="mt-1 font-semibold">{ticket.tier_name}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold tracking-widest text-text-muted uppercase">Seat</dt>
          <dd className="mt-1 font-semibold">{ticket.seat_label ?? "General admission"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold tracking-widest text-text-muted uppercase">Ticket code</dt>
          <dd className="mt-1 font-semibold tabular-nums">{ticket.ticket_code}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold tracking-widest text-text-muted uppercase">Status</dt>
          <dd className="mt-1">
            <StatusBadge status={status} />
          </dd>
        </div>
      </dl>

      {usable && (
        <div className="space-y-2 px-6 pb-6">
          {transferLocked ? (
            <Button variant="outline" disabled className="h-11 w-full rounded-full">
              Transfer ticket
            </Button>
          ) : (
            <TransferDialog ticket={ticket} ownerEmail={ownerEmail} onTransferred={setTransferredTo} />
          )}
          <p className="text-center text-xs text-text-muted">
            {transferLocked
              ? `Transfers are locked from ${TRANSFER_LOCK_HOURS} hours before the show.`
              : `Can't go? Send it to a friend until ${TRANSFER_LOCK_HOURS} hours before the show.`}
          </p>
        </div>
      )}
    </TicketCard>
  );
}
