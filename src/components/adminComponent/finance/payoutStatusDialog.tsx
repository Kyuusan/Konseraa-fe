"use client";

import { useState, useTransition } from "react";
import { updatePayoutAction } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/animate-ui/components/radix/dialog";
import { OptionSelect } from "@/components/organizerComponent/shared/optionSelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/format";
import type { AdminPayout } from "@/types/admin";
import { PAYOUT_MOVES, type PAYOUT_STATUSES, PayoutStatusChangeSchema } from "@/types/payout";

type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

const STATUS_LABELS: Record<PayoutStatus, string> = {
  scheduled: "Scheduled: back in the queue, amounts worked out again",
  processing: "Processing: the transfer has started",
  paid: "Paid: the money arrived",
  failed: "Failed: the transfer bounced",
  on_hold: "On hold: stop for now",
};

interface PayoutStatusDialogProps {
  payout: AdminPayout | null;
  onClose: () => void;
  onSaved: (payout: AdminPayout) => void;
}

export function PayoutStatusDialog({ payout, onClose, onSaved }: PayoutStatusDialogProps) {
  return (
    <Dialog open={payout !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-[20px] border-text-primary/10 bg-bg-surface p-6 sm:max-w-md">
        {/* Keyed so every payout opens with a clean form. */}
        {payout && <PayoutStatusForm key={payout.id} payout={payout} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function PayoutStatusForm({ payout, onClose, onSaved }: { payout: AdminPayout } & Omit<PayoutStatusDialogProps, "payout">) {
  const moves = PAYOUT_MOVES[payout.status];
  const [status, setStatus] = useState<PayoutStatus>(moves.includes("paid") ? "paid" : (moves[0] ?? payout.status));
  const [reference, setReference] = useState(payout.bank_reference ?? "");
  const [error, setError] = useState<string>();
  const [pending, startSaving] = useTransition();
  const { bank_name, account_holder, account_number } = payout.bank_account;

  function save() {
    const result = PayoutStatusChangeSchema.safeParse({ status, bank_reference: reference.trim() || undefined });
    if (!result.success) {
      setError(result.error.issues[0]?.message);
      return;
    }
    startSaving(async () => {
      const answer = await updatePayoutAction(payout.id, result.data);
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      onSaved(answer.data);
    });
  }

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="font-heading text-2xl">Update payout</DialogTitle>
        <DialogDescription className="text-text-primary/70">
          {payout.event_title} by {payout.organizer_name}
        </DialogDescription>
      </DialogHeader>

      <dl className="divide-y divide-text-primary/10 rounded-2xl bg-bg-surface-2 px-4 text-sm">
        <div className="flex justify-between gap-4 py-3">
          <dt className="font-semibold">Send to the organizer</dt>
          <dd className="font-heading text-lg font-bold tabular-nums">{formatPrice(payout.net_amount)}</dd>
        </div>
        <div className="space-y-1 py-3">
          <dt className="text-text-primary/70">Bank account</dt>
          {bank_name && account_number ? (
            <dd>
              <p className="font-semibold">{bank_name}</p>
              <p className="font-mono tracking-wider">{account_number}</p>
              <p className="text-text-primary/70">{account_holder}</p>
            </dd>
          ) : (
            <dd className="text-warning">The organizer hasn&apos;t added a bank account yet.</dd>
          )}
        </div>
      </dl>

      <div className="space-y-2">
        <Label htmlFor="payout-status" className="text-sm font-semibold">
          New status
        </Label>
        <OptionSelect
          id="payout-status"
          value={status}
          options={moves.map((value) => ({ value, label: STATUS_LABELS[value] }))}
          onChange={(next) => {
            setStatus(next);
            setError(undefined);
          }}
        />
      </div>

      {status === "paid" && (
        <div className="space-y-2">
          <Label htmlFor="payout-reference" className="text-sm font-semibold">
            Bank transfer reference
          </Label>
          <Input
            id="payout-reference"
            value={reference}
            onChange={(event) => {
              setReference(event.target.value);
              setError(undefined);
            }}
            aria-invalid={error ? true : undefined}
            autoComplete="off"
            placeholder="From the bank's transfer receipt"
            className="h-11 font-mono"
          />
          <p className="text-xs text-text-muted">Paid is final: it can&apos;t be changed afterwards.</p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" hoverScale={1} onClick={onClose} className="rounded-full">
          Cancel
        </Button>
        <Button hoverScale={1.02} disabled={pending} onClick={save} className="rounded-full font-semibold">
          {pending ? "Saving…" : status === "paid" ? "Mark paid" : "Save"}
        </Button>
      </div>
    </>
  );
}
