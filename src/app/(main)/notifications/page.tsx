import { NotificationCenter } from "@/components/accountComponent/notificationCenter";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getNotifications } from "@/lib/api/notifications";
import { requireMe } from "@/lib/auth/currentUser";

export default async function Page() {
  const [me, notifications] = await Promise.all([requireMe("/notifications"), getNotifications()]);
  const isOrganizer = me.roles.includes("organizer");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Notifications"
        description={isOrganizer ? "Your bookings and your events as an organizer, in one place." : "Bookings, reminders and updates on your events."}
      />
      <NotificationCenter notifications={notifications} />
    </div>
  );
}
