"use client";

import { useRouter } from "next/navigation";
import { OptionSelect } from "@/components/organizerComponent/shared/optionSelect";
import { AUDIT_ACTIONS, type AuditAction } from "@/types/system";

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  create: "Created",
  update: "Changed",
  delete: "Deleted",
  approve: "Approved",
  reject: "Rejected",
  login: "Signed in",
  payout: "Payout",
  refund: "Refund",
};

/** Filtering reloads the page with ?action= so the log stays a server-rendered list. */
export function AuditActionFilter({ value }: { value: AuditAction | "all" }) {
  const router = useRouter();
  return (
    <div className="sm:w-52">
      <label htmlFor="audit-action" className="sr-only">
        Action
      </label>
      <OptionSelect
        id="audit-action"
        value={value}
        options={[
          { value: "all", label: "Every action" },
          ...AUDIT_ACTIONS.map((action) => ({ value: action, label: AUDIT_ACTION_LABELS[action] })),
        ]}
        onChange={(next) => router.push(next === "all" ? "/admin/audit-log" : `/admin/audit-log?action=${next}`)}
      />
    </div>
  );
}
