"use client";

import { Flag } from "lucide-react";
import { type SubmitEvent, useState, useTransition } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/animate-ui/components/radix/dialog";
import { FormField } from "@/components/organizerComponent/onboarding/formField";
import { OptionSelect } from "@/components/organizerComponent/shared/optionSelect";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { REASONS_FOR, REPORT_REASON_LABELS, type ReportReason, type ReportTarget, ReportFormSchema } from "@/types/community";
import { reportAction } from "./actions";

const COPY: Record<ReportTarget, { trigger: string; title: string; description: string }> = {
  review: {
    trigger: "Report",
    title: "Report this review",
    description: "An admin checks every report and hides reviews that break the rules.",
  },
  question: {
    trigger: "Report",
    title: "Report this post",
    description: "An admin checks every report and hides posts that break the rules.",
  },
  event: {
    trigger: "Report this event",
    title: "Report this event",
    description: "Tell us what is wrong with this listing. An admin will look into it.",
  },
  booking: {
    trigger: "Report a problem",
    title: "Report a problem with this order",
    description: "Something wrong with your tickets or payment? An admin will look into it and contact you by email.",
  },
};

interface ReportDialogProps {
  target: ReportTarget;
  targetId: string;
  /** Small text link (inside a review or post) instead of an outline button. */
  compact?: boolean;
}

export function ReportDialog({ target, targetId, compact = false }: ReportDialogProps) {
  const reasons = REASONS_FOR[target];
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>(reasons[0]);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startSending] = useTransition();
  const copy = COPY[target];

  function handleOpenChange(next: boolean) {
    if (next) {
      setReason(reasons[0]);
      setDetails("");
      setError(null);
      setSent(false);
    }
    setOpen(next);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = ReportFormSchema.safeParse({
      target_type: target,
      target_id: targetId,
      reason,
      details,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the details.");
      return;
    }
    setError(null);
    startSending(async () => {
      const answer = await reportAction(parsed.data);
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      setSent(true);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {compact ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs text-text-primary/60 transition-colors hover:text-accent-pink focus-visible:text-accent-pink focus-visible:outline-none"
          >
            <Flag className="size-3.5" aria-hidden="true" />
            {copy.trigger}
          </button>
        ) : (
          <Button variant="outline" hoverScale={1.02} className="h-10 rounded-full px-4 font-semibold">
            <Flag aria-hidden="true" />
            {copy.trigger}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="gap-5 rounded-[20px] border-text-primary/10 bg-bg-surface p-6 sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-2xl">{sent ? "Thanks for letting us know" : copy.title}</DialogTitle>
          <DialogDescription className="text-text-primary/70">
            {sent ? "Your report reached the Konsera team. You'll hear from us by email if we need more details." : copy.description}
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <Button hoverScale={1.02} className="h-11 w-full rounded-full font-semibold" onClick={() => setOpen(false)}>
            Done
          </Button>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <FormField id={`report-reason-${targetId}`} label="Reason">
              <OptionSelect
                id={`report-reason-${targetId}`}
                value={reason}
                options={reasons.map((value) => ({
                  value,
                  label: REPORT_REASON_LABELS[value],
                }))}
                onChange={setReason}
              />
            </FormField>
            <FormField id={`report-details-${targetId}`} label="Details (optional)" hint="What happened? Up to 1,000 characters.">
              <Textarea
                id={`report-details-${targetId}`}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={1000}
                rows={4}
                className={cn("resize-none", error && "border-danger")}
              />
            </FormField>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <Button type="submit" hoverScale={1.02} disabled={pending} className="h-11 w-full rounded-full font-semibold">
              {pending ? "Sending…" : "Send report"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
