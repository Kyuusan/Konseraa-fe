import type { ReactNode } from "react";
import { GateHeader } from "@/components/gateComponent/gateHeader";
import { requireGatekeeper } from "@/components/gateComponent/requireGatekeeper";
import { getUnreadCount } from "@/lib/api/notifications";
import { accountOf } from "@/lib/auth/currentUser";

export default async function GateLayout({ children }: { children: ReactNode }) {
  const me = await requireGatekeeper();

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <GateHeader name={accountOf(me).name} unread={await getUnreadCount()} />
      <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6">{children}</main>
    </div>
  );
}
