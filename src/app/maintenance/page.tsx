import type { Metadata } from "next";
import { AuthShell } from "@/app/(auth)/authShell";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { apiRequest } from "@/lib/api/client";
import { SystemStatusSchema } from "@/types/system";

export const metadata: Metadata = { title: "Down for maintenance · Konsera" };

// The proxy rewrites every page here while an admin has maintenance mode on.
export default async function MaintenancePage() {
  const status = await apiRequest("/system/status", { schema: SystemStatusSchema });
  const on = !status.ok || status.data.maintenance;
  const message = status.ok ? status.data.message.trim() : "";

  return (
    <AuthShell panelLine="Back on" panelHighlight="stage soon.">
      <div className="mt-14 space-y-5">
        <h1 className="font-heading text-4xl leading-[1.05] font-bold tracking-tight">{on ? "We're tuning up" : "We're back"}</h1>
        {/* Plain text: the admin's message is never rendered as HTML. */}
        <p className="text-text-primary/80">
          {on
            ? message || "Konsera is down for maintenance. Your tickets and orders are safe. Try again in a little while."
            : "Maintenance is over. Everything works again."}
        </p>
        <ButtonLink href="/" hoverScale={1.02} className="h-11 rounded-full px-6 font-semibold">
          {on ? "Try again" : "Go to Konsera"}
        </ButtonLink>
      </div>
    </AuthShell>
  );
}
