import type { ReactNode } from "react";
import { OrganizerSidebar } from "@/components/layout/sidebar/organizerSidebar";
import { requireMe } from "@/lib/auth/currentUser";

export default async function OrganizerLayout({ children }: { children: ReactNode }) {
  const me = await requireMe("/organizer");

  // The organizer sidebar only exists once the organizer is approved; before
  // that, /organizer is an introduction or the application status.
  if (me.organizer?.verification_status !== "approved") return <div>{children}</div>;

  return (
    <div className="md:flex md:items-start md:gap-6">
      <OrganizerSidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
