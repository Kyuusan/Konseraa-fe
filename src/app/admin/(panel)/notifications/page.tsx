import { NotificationCenter } from "@/components/accountComponent/notificationCenter";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getNotifications } from "@/lib/api/notifications";

export default async function Page() {
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader eyebrow="Admin" title="Notifications" description="New reviews, applications, payouts and refunds." />
      <NotificationCenter notifications={await getNotifications()} />
    </div>
  );
}
