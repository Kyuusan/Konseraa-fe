import { CommissionManager } from "@/components/adminComponent/system/commissionManager";
import { MaintenanceForm } from "@/components/adminComponent/system/maintenanceForm";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getAdminEvents, getAdminVerifications } from "@/lib/api/admin";
import { getCommissions, getMaintenance } from "@/lib/api/system";

export default async function Page() {
  const [maintenance, commissions, verifications, events] = await Promise.all([
    getMaintenance(),
    getCommissions(),
    getAdminVerifications(["approved"]),
    getAdminEvents(),
  ]);
  const organizers = [...new Map(verifications.map((row) => [row.organizer.id, row.organizer.company_name])).entries()]
    .map(([value, label]) => ({ value, label }))
    .toSorted((a, b) => a.label.localeCompare(b.label));
  const eventOptions = events.map((event) => ({ value: event.id, label: event.title })).toSorted((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Admin" title="System" description="Take Konsera offline for maintenance and set the platform fee." />
      <MaintenanceForm initial={maintenance} />
      <CommissionManager commissions={commissions} organizers={organizers} events={eventOptions} />
    </div>
  );
}
