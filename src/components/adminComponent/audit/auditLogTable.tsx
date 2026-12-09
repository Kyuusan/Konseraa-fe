import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/tableBase";
import { formatDateTime } from "@/lib/format";
import type { AuditEntry } from "@/types/system";
import { ADMIN_TIME_ZONE } from "../dashboard/reviewQueueCard";
import { AUDIT_ACTION_LABELS } from "./auditActionFilter";

const TONE: Partial<Record<AuditEntry["action"], string>> = {
  approve: "bg-accent-lime text-bg-base",
  reject: "bg-danger text-bg-base",
  delete: "bg-danger text-bg-base",
  refund: "bg-accent-pink text-bg-base",
  payout: "bg-accent-pink text-bg-base",
};

const entityLabel = (entity: string) => entity.replaceAll("_", " ").replaceAll("-", " ");

/** What was sent, without secrets (the backend masks passwords and tokens). Plain text only. */
function Details({ details }: { details: AuditEntry["details"] }) {
  if (!details) return <span className="text-text-muted">—</span>;
  const route = typeof details.route === "string" ? details.route : null;
  return (
    <details className="max-w-md text-sm">
      <summary className="cursor-pointer font-mono text-xs text-text-primary/80 hover:text-accent-lime">{route ?? "Show details"}</summary>
      <pre className="mt-2 max-h-56 overflow-auto rounded-xl bg-bg-base p-3 font-mono text-xs whitespace-pre-wrap text-text-primary/80">
        {JSON.stringify(details, null, 2)}
      </pre>
    </details>
  );
}

export function AuditLogTable({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="overflow-x-auto rounded-[20px] bg-bg-surface">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>On</TableHead>
            <TableHead>Request</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((entry) => (
            <TableRow key={entry.id} className="align-top">
              <TableCell className="text-sm whitespace-nowrap text-text-primary/70">
                {formatDateTime(entry.created_at, ADMIN_TIME_ZONE)}
              </TableCell>
              <TableCell>
                <p className="font-medium">{entry.actor_name ?? "System"}</p>
                {entry.actor_email && <p className="text-xs text-text-primary/60">{entry.actor_email}</p>}
                {entry.ip_address && <p className="font-mono text-xs text-text-muted">{entry.ip_address}</p>}
              </TableCell>
              <TableCell>
                <Badge className={TONE[entry.action] ?? "bg-bg-surface-2 text-text-muted"}>{AUDIT_ACTION_LABELS[entry.action]}</Badge>
              </TableCell>
              <TableCell>
                <p className="capitalize">{entityLabel(entry.entity_type)}</p>
                {entry.entity_id && <p className="font-mono text-xs text-text-muted">{entry.entity_id.slice(0, 8)}</p>}
              </TableCell>
              <TableCell>
                <Details details={entry.details} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
