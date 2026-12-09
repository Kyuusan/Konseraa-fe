import { Button } from "@/components/animate-ui/components/buttons/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/tableBase";
import { StatusBadge } from "@/components/userComponent/shared/statusBadge";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { AdminPayout } from "@/types/admin";
import { ADMIN_TIME_ZONE } from "../dashboard/reviewQueueCard";

export const payoutDay = (iso: string) => formatDateTime(iso, ADMIN_TIME_ZONE, { day: "numeric", month: "short", year: "numeric" });

interface PayoutSectionProps {
  id: string;
  title: string;
  payouts: AdminPayout[];
  empty: string;
  /** Left out for paid payouts, which are final. */
  onUpdate?: (payout: AdminPayout) => void;
}

export function PayoutSection({ id, title, payouts, empty, onUpdate }: PayoutSectionProps) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="font-heading text-xl font-semibold">
        {title}
      </h2>
      {payouts.length === 0 ? (
        <p className="rounded-[20px] bg-bg-surface p-5 text-sm text-text-primary/70">{empty}</p>
      ) : (
        <div className="overflow-hidden rounded-[20px] bg-bg-surface">
          <Table className="min-w-220">
            <TableHeader>
              <TableRow>
                <TableHead>Organizer</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Fee (buyers)</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Bank reference</TableHead>
                <TableHead>Status</TableHead>
                {onUpdate && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {payouts.map((payout) => (
                <TableRow key={payout.id}>
                  <TableCell>
                    <p className="font-semibold">{payout.organizer_name}</p>
                    <p className="max-w-56 truncate text-xs text-text-primary/70">{payout.event_title}</p>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatPrice(payout.gross_amount)}</TableCell>
                  <TableCell className="text-right tabular-nums text-text-primary/80">{formatPrice(payout.commission_amount)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatPrice(payout.net_amount)}</TableCell>
                  <TableCell className="whitespace-nowrap text-text-primary/80">{payoutDay(payout.paid_at ?? payout.scheduled_at)}</TableCell>
                  <TableCell className="font-mono text-xs text-text-primary/70">{payout.bank_reference ?? "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={payout.status} />
                  </TableCell>
                  {onUpdate && (
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        hoverScale={1.02}
                        onClick={() => onUpdate(payout)}
                        aria-label={`Update the payout for ${payout.event_title}`}
                        className="rounded-full font-semibold"
                      >
                        Update
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
