import { getAdminUsers } from "@/lib/api/admin";
import { UserManager } from "@/components/adminComponent/users/userManager";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";

export default async function Page() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin"
        title="Users"
        description="Everyone with a Konsera account. Suspend or ban accounts that break the rules; organizer approval happens under Verifications."
      />
      <UserManager users={await getAdminUsers()} />
    </div>
  );
}
