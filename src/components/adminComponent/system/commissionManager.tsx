"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCommissionAction } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/tableBase";
import { formatDateTime } from "@/lib/format";
import type { Commission } from "@/types/system";
import { ADMIN_TIME_ZONE } from "../dashboard/reviewQueueCard";
import { CommissionForm, type ScopeOption } from "./commissionForm";

const SCOPE_LABELS = { global: "Every event", organizer: "Organizer", event: "Event" } as const;

interface CommissionManagerProps {
  commissions: Commission[];
  organizers: ScopeOption[];
  events: ScopeOption[];
}

/** The newest rate per target is the one in force; event beats organizer beats the global default. */
function inForce(commissions: Commission[]) {
  const now = Date.now();
  const seen = new Set<string>();
  const active = new Set<string>();
  for (const item of commissions.toSorted((a, b) => b.effective_from.localeCompare(a.effective_from))) {
    const key = `${item.scope}:${item.scope_ref_id ?? ""}`;
    if (seen.has(key) || Date.parse(item.effective_from) > now) continue;
    seen.add(key);
    active.add(item.id);
  }
  return active;
}

// Platform fee (PRD §9.2): paid by the buyer on top of the ticket price; the organizer's payout is not cut.
export function CommissionManager({ commissions, organizers, events }: CommissionManagerProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startDeleting] = useTransition();
  const active = inForce(commissions);
  const names = new Map([...organizers, ...events].map((item) => [item.value, item.label]));

  function remove(id: string) {
    setError(null);
    startDeleting(async () => {
      const answer = await deleteCommissionAction(id);
      if (!answer.ok) setError(answer.error);
      else router.refresh();
    });
  }

  return (
    <section className="space-y-5 rounded-[20px] bg-bg-surface p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="font-heading text-xl font-semibold">Platform fee</h2>
        <p className="text-sm text-text-primary/70">
          Buyers pay this on top of the ticket price at checkout. A fee for one event beats one for its organizer, which beats the default
          for every event. Only new orders use a changed fee.
        </p>
      </div>
      <CommissionForm organizers={organizers} events={events} onAdded={() => router.refresh()} />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {commissions.length === 0 ? (
        <p className="text-sm text-text-muted">No fee is set yet, so checkout charges no platform fee.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Applies to</TableHead>
                <TableHead className="text-right">Fee</TableHead>
                <TableHead>Since</TableHead>
                <TableHead>State</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Remove</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {commissions.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{SCOPE_LABELS[item.scope]}</p>
                    {item.scope_ref_id && (
                      <p className="text-xs text-text-primary/60">{names.get(item.scope_ref_id) ?? "Removed or not listed"}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono">{item.rate_percentage}%</TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-text-primary/70">
                    {formatDateTime(item.effective_from, ADMIN_TIME_ZONE)}
                  </TableCell>
                  <TableCell>
                    {active.has(item.id) ? (
                      <Badge className="bg-accent-lime text-bg-base">In force</Badge>
                    ) : (
                      <Badge className="bg-bg-surface-2 text-text-muted">Replaced</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      hoverScale={1}
                      disabled={pending}
                      onClick={() => remove(item.id)}
                      aria-label={`Remove the ${item.rate_percentage}% fee`}
                      className="rounded-full text-text-primary/70 hover:text-danger"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
