import { AuditActionFilter } from "@/components/adminComponent/audit/auditActionFilter";
import { AuditLogTable } from "@/components/adminComponent/audit/auditLogTable";
import { param } from "@/components/userComponent/checkout/checkoutParams";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { AUDIT_PAGE_SIZE, getAuditLog } from "@/lib/api/system";
import { AUDIT_ACTIONS } from "@/types/system";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: PageProps) {
  const query = await searchParams;
  const action = AUDIT_ACTIONS.find((item) => item === param(query, "action"));
  const page = Math.max(1, Math.min(1000, Number.parseInt(param(query, "page") ?? "1", 10) || 1));
  const entries = await getAuditLog(page, action);
  const href = (to: number) => `/admin/audit-log?${new URLSearchParams({ ...(action ? { action } : {}), page: String(to) })}`;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin"
        title="Audit log"
        description="Every change made by an admin, and every admin sign-in, newest first. Entries can't be edited or removed."
        actions={<AuditActionFilter value={action ?? "all"} />}
      />
      {entries.length === 0 ? (
        <EmptyState
          title={page > 1 ? "No older entries" : "Nothing logged yet"}
          description={page > 1 ? "You reached the start of the log." : "Admin changes and sign-ins show up here."}
        />
      ) : (
        <AuditLogTable entries={entries} />
      )}
      <nav aria-label="Audit log pages" className="flex items-center justify-between gap-3">
        {page > 1 ? (
          <ButtonLink href={href(page - 1)} variant="outline" className="h-10 rounded-full px-5">
            Newer
          </ButtonLink>
        ) : (
          <span />
        )}
        <p className="text-sm text-text-muted">Page {page}</p>
        {entries.length === AUDIT_PAGE_SIZE ? (
          <ButtonLink href={href(page + 1)} variant="outline" className="h-10 rounded-full px-5">
            Older
          </ButtonLink>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
