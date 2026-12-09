import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminHeadbar } from "@/components/layout/headbar/adminHeadbar";
import { AdminSidebar } from "@/components/layout/sidebar/adminSidebar";
import { getUnreadCount } from "@/lib/api/notifications";
import { accountOf, getMe, homeFor, isAdmin } from "@/lib/auth/currentUser";

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/admin/login");
  if (!isAdmin(me)) redirect(homeFor(me.roles));

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <AdminHeadbar account={accountOf(me)} unread={await getUnreadCount()} />
      <div className="px-3 pt-3 pb-10 sm:px-6 md:flex md:items-start md:gap-6">
        <AdminSidebar />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
