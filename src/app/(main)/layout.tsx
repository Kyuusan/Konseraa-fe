import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { UserHeadbar } from "@/components/layout/headbar/userHeadbar";
import { getUnreadCount } from "@/lib/api/notifications";
import { accountOf, getMe, isGatekeeper } from "@/lib/auth/currentUser";

export default async function MainLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  // Gatekeeper accounts only get the gate pages (agreed scope).
  if (me && isGatekeeper(me)) redirect("/gate");
  const unread = me ? await getUnreadCount() : 0;

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <UserHeadbar account={me ? accountOf(me) : null} unread={unread} />
      {/* Bottom padding on mobile keeps content clear of the floating bottom nav. */}
      <div className="px-3 pt-3 pb-28 sm:px-6 md:pb-10">{children}</div>
    </div>
  );
}
