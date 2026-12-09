"use client";

import { useState, useTransition } from "react";
import { cancelOrderAction } from "@/app/(main)/checkout/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/animate-ui/components/radix/dialog";
import { cn } from "@/lib/utils";

interface CancelOrderDialogProps {
  bookingCode: string;
  onCancelled: () => void;
  triggerClassName?: string;
}

// DELETE /checkout/bookings/{id}: only for orders not paid yet; the tickets go back on sale.
export function CancelOrderDialog({ bookingCode, onCancelled, triggerClassName }: CancelOrderDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startCancelling] = useTransition();

  function cancel() {
    setError(undefined);
    startCancelling(async () => {
      const answer = await cancelOrderAction(bookingCode);
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      setOpen(false);
      onCancelled();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" hoverScale={1} className={cn("rounded-full", triggerClassName)}>
          Cancel order
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-5 rounded-[20px] border-text-primary/10 bg-bg-surface p-6 sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-2xl">Cancel {bookingCode}?</DialogTitle>
          <DialogDescription className="text-text-primary/70">
            The tickets held for you are released and the payment code stops working. Don&apos;t pay for this order after
            cancelling it.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" hoverScale={1} onClick={() => setOpen(false)} className="rounded-full">
            Keep order
          </Button>
          <Button
            variant="destructive"
            hoverScale={1}
            disabled={pending}
            onClick={cancel}
            className="rounded-full bg-danger font-semibold text-bg-base hover:bg-danger/90 dark:bg-danger"
          >
            {pending ? "Cancelling…" : "Cancel order"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
