import { z } from "zod";

// Admin system configuration (PRD §3G): maintenance mode, platform fees
// (commission_settings) and the audit trail. Shapes follow konsera-backend.

const IsoDateTime = z.iso.datetime({ offset: true });

export const MAINTENANCE_MESSAGE_MAX = 300;

export const MaintenanceSchema = z.object({
  enabled: z.boolean(),
  message: z.string(),
  updated_at: IsoDateTime.nullish(),
});
export type Maintenance = z.infer<typeof MaintenanceSchema>;

export const MaintenanceFormSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().max(MAINTENANCE_MESSAGE_MAX, `Keep it under ${MAINTENANCE_MESSAGE_MAX} characters.`),
});
export type MaintenanceForm = z.infer<typeof MaintenanceFormSchema>;

/** GET /system/status (public). */
export const SystemStatusSchema = z.object({
  maintenance: z.boolean(),
  message: z.string(),
});
export type SystemStatus = z.infer<typeof SystemStatusSchema>;

export const COMMISSION_SCOPES = ["global", "organizer", "event"] as const;
export type CommissionScope = (typeof COMMISSION_SCOPES)[number];

export const CommissionSchema = z.object({
  id: z.uuid(),
  scope: z.enum(COMMISSION_SCOPES),
  scope_ref_id: z.uuid().nullish(),
  rate_percentage: z.number(),
  effective_from: IsoDateTime,
  created_at: IsoDateTime,
});
export type Commission = z.infer<typeof CommissionSchema>;

/** PRD §9.2 puts the fee at 5–10%; the backend accepts 0–100. */
export const CommissionFormSchema = z
  .object({
    scope: z.enum(COMMISSION_SCOPES),
    scope_ref_id: z.uuid().optional(),
    rate_percentage: z.number("Enter a percentage.").min(0, "Use 0 to 100.").max(100, "Use 0 to 100."),
  })
  .refine((value) => value.scope === "global" || value.scope_ref_id !== undefined, {
    message: "Choose who this fee applies to.",
    path: ["scope_ref_id"],
  });
export type CommissionForm = z.infer<typeof CommissionFormSchema>;

export const AUDIT_ACTIONS = ["create", "update", "delete", "approve", "reject", "login", "payout", "refund"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AuditEntrySchema = z.object({
  id: z.uuid(),
  action: z.enum(AUDIT_ACTIONS),
  entity_type: z.string(),
  entity_id: z.uuid().nullable(),
  /** The route, its parameters and the request body (secrets removed). */
  details: z.record(z.string(), z.unknown()).nullable(),
  actor_name: z.string().nullable(),
  actor_email: z.string().nullable(),
  ip_address: z.string().nullable(),
  created_at: IsoDateTime,
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;
