import { cn } from "@/lib/utils";
import type { CheckInOutcome, CheckInResult } from "@/types/gatekeeper";

// Big colour feedback (PRD §13.9): green admits, yellow needs a check, red refuses.
const LOOK: Record<CheckInResult | "queued", { title: string; className: string }> = {
  success: { title: "Valid", className: "bg-accent-lime text-bg-base" },
  duplicate: { title: "Already scanned", className: "bg-warning text-bg-base" },
  expired: { title: "Code expired", className: "bg-danger text-bg-base" },
  invalid: { title: "Invalid ticket", className: "bg-danger text-bg-base" },
  not_yet_open: { title: "Gate not open", className: "bg-warning text-bg-base" },
  closed: { title: "Gate closed", className: "bg-warning text-bg-base" },
  queued: { title: "Saved offline", className: "bg-bg-surface-2 text-text-primary" },
};

export type ScanFeedback = (CheckInOutcome & { queued?: false }) | { queued: true };

export function ScanResultPanel({ feedback }: { feedback: ScanFeedback | null }) {
  if (!feedback) {
    return (
      <div className="rounded-[20px] border border-dashed border-text-primary/20 p-6 text-center text-sm text-text-primary/70">
        Scan results show here.
      </div>
    );
  }

  const look = LOOK[feedback.queued ? "queued" : feedback.result];

  return (
    <div role="status" aria-live="assertive" className={cn("space-y-2 rounded-[20px] p-6", look.className)}>
      <p className="font-heading text-3xl font-bold sm:text-4xl">{look.title}</p>
      {feedback.queued ? (
        <p className="font-medium">This scan is stored on this device and will be checked when the connection is back.</p>
      ) : (
        <>
          <p className="font-medium">{feedback.message}</p>
          {feedback.ticket && (
            <p className="font-mono text-sm font-semibold">
              {feedback.ticket.ticket_code}
              {feedback.ticket.holder_name && ` · ${feedback.ticket.holder_name}`}
              {feedback.ticket.tier_name && ` · ${feedback.ticket.tier_name}`}
            </p>
          )}
        </>
      )}
    </div>
  );
}
