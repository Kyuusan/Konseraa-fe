"use client";

import { useState, useTransition } from "react";
import { decideReportAction } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Checkbox } from "@/components/animate-ui/components/radix/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/animate-ui/components/radix/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ContentReport } from "@/types/community";

interface ReportDecisionDialogProps {
  report: ContentReport | null;
  onClose: () => void;
  onDecided: (id: string, status: "resolved" | "dismissed", hidden: boolean) => void;
}

/** Resolve (optionally hiding the reported review or post) or dismiss a report. */
export function ReportDecisionDialog({ report, onClose, onDecided }: ReportDecisionDialogProps) {
  const [note, setNote] = useState("");
  const [hide, setHide] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startSaving] = useTransition();
  const canHide =
    report !== null && (report.target_type === "review" || report.target_type === "question") && report.target_visible === true;

  function decide(status: "resolved" | "dismissed") {
    if (!report) return;
    setError(null);
    const hideContent = status === "resolved" && canHide && hide;
    startSaving(async () => {
      const answer = await decideReportAction(report.id, { status, note: note.trim() || undefined, hide_content: hideContent });
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      onDecided(report.id, status, hideContent);
      setNote("");
      setHide(false);
    });
  }

  return (
    <Dialog
      open={report !== null}
      onOpenChange={(open) => {
        if (open) return;
        setNote("");
        setHide(false);
        setError(null);
        onClose();
      }}
    >
      <DialogContent className="gap-5 rounded-[20px] border-text-primary/10 bg-bg-surface p-6 sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-2xl">Handle report</DialogTitle>
          <DialogDescription className="text-text-primary/70">
            Resolve it when the report is right, or dismiss it when nothing breaks the rules. Other open reports on the same post close when
            you hide it.
          </DialogDescription>
        </DialogHeader>
        {report?.target_text && (
          <blockquote className="max-h-40 overflow-y-auto rounded-2xl bg-bg-base p-4 text-sm whitespace-pre-line text-text-primary/90">
            {report.target_text}
          </blockquote>
        )}
        {canHide && (
          <div className="flex items-start gap-3">
            <Checkbox
              id="report-hide"
              checked={hide}
              onCheckedChange={(value) => setHide(value === true)}
              className="mt-0.5 border-text-primary/50 data-[state=checked]:border-accent-lime data-[state=checked]:bg-accent-lime data-[state=checked]:text-bg-base"
            />
            <Label htmlFor="report-hide" className="text-sm leading-5 font-normal">
              Hide this {report?.target_type === "review" ? "review" : "post"} from the event page when resolving
            </Label>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="report-note" className="text-sm font-medium">
            Note (optional)
          </Label>
          <Textarea
            id="report-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="What you checked or did, for the record."
            className="resize-none bg-bg-base"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" hoverScale={1} disabled={pending} onClick={() => decide("dismissed")} className="h-11 rounded-full px-5">
            Dismiss
          </Button>
          <Button hoverScale={1.02} disabled={pending} onClick={() => decide("resolved")} className="h-11 rounded-full px-5 font-semibold">
            {pending ? "Saving…" : "Resolve"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
