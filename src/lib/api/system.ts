import "server-only";
import { z } from "zod";
import { requireToken } from "@/lib/auth/currentUser";
import { ContentReportSchema } from "@/types/community";
import { type AuditAction, AuditEntrySchema, CommissionSchema, MaintenanceSchema } from "@/types/system";
import { apiRequest } from "./client";

const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullable()
    .transform((value) => value ?? []);

async function get<T extends z.ZodType>(path: string, schema: T) {
  const result = await apiRequest(path, {
    token: await requireToken(),
    schema,
  });
  return result.ok ? result.data : null;
}

export const getMaintenance = () => get("/admin/settings/maintenance", MaintenanceSchema);

export async function getCommissions() {
  return (await get("/admin/commissions", list(CommissionSchema))) ?? [];
}

/** Open reports first (oldest first), then the handled ones, newest first. */
export async function getContentReports() {
  return (await get("/admin/reports", list(ContentReportSchema))) ?? [];
}

export const AUDIT_PAGE_SIZE = 50;

export async function getAuditLog(page: number, action?: AuditAction) {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(AUDIT_PAGE_SIZE),
  });
  if (action) query.set("action", action);
  return (await get(`/admin/audit-logs?${query}`, list(AuditEntrySchema))) ?? [];
}
