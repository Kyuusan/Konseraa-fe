import { z } from "zod";

// Gatekeepers are users with the `gatekeeper` role, created by an organizer and
// assigned to some of its events (konsera-backend models/gate_model.go).

const IsoDateTime = z.iso.datetime({ offset: true });

export const GATEKEEPER_STATUSES = ["active", "disabled"] as const;

/** models.Gatekeeper: GET /organizer/gatekeepers. */
export const GatekeeperSchema = z.object({
  id: z.uuid(),
  organizer_id: z.uuid(),
  full_name: z.string(),
  email: z.email(),
  status: z.enum(GATEKEEPER_STATUSES),
  /** Still on the temporary password the organizer set. */
  must_change_password: z.boolean(),
  /** Events this gatekeeper may scan for. */
  event_ids: z.array(z.uuid()).nullable().transform((value) => value ?? []),
  last_login_at: IsoDateTime.nullable(),
  created_at: IsoDateTime,
});
export type Gatekeeper = z.infer<typeof GatekeeperSchema>;

export const GatekeeperFormSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the gatekeeper's name."),
  email: z.email("Enter a valid email."),
  event_ids: z.array(z.string()).min(1, "Assign at least one event."),
  /** Temporary password; the gatekeeper changes it at first sign-in. */
  password: z.string().min(10, "Use at least 10 characters."),
});
export type GatekeeperForm = z.input<typeof GatekeeperFormSchema>;

/** models.GateSession: GET /gate/sessions. Gate hours come from the backend. */
export const GateSessionApiSchema = z.object({
  id: z.uuid(),
  event_id: z.uuid(),
  event_title: z.string(),
  session_name: z.string().nullable(),
  venue_name: z.string(),
  venue_timezone: z.string(),
  start_at: IsoDateTime,
  end_at: IsoDateTime,
  gate_open_at: IsoDateTime,
  gate_close_at: IsoDateTime,
});

/** Results of POST /check-ins (check_ins.result in the backend). */
export const CHECK_IN_RESULTS = ["success", "duplicate", "invalid", "expired", "not_yet_open", "closed"] as const;
export type CheckInResult = (typeof CHECK_IN_RESULTS)[number];

/** models.CheckInOutcome: the answer to one scan. */
export const CheckInOutcomeSchema = z.object({
  result: z.enum(CHECK_IN_RESULTS),
  message: z.string(),
  ticket: z
    .object({
      ticket_code: z.string(),
      holder_name: z.string(),
      tier_name: z.string(),
      session_name: z.string().nullable(),
      event_title: z.string(),
    })
    .nullable(),
  scanned_at: IsoDateTime,
});
export type CheckInOutcome = z.infer<typeof CheckInOutcomeSchema>;

/** models.CheckInLog: GET /gate/sessions/{id}/check-ins. */
export const CheckInSchema = z.object({
  id: z.uuid(),
  result: z.enum(CHECK_IN_RESULTS),
  ticket_code: z.string(),
  holder_name: z.string(),
  tier_name: z.string(),
  scanned_at: IsoDateTime,
  is_offline_sync: z.boolean(),
  scanned_by: z.string(),
});
export type CheckIn = z.infer<typeof CheckInSchema>;

/** models.CheckInStats: GET /gate/sessions/{id}/stats. */
export const CheckInStatsSchema = z.object({
  event_session_id: z.uuid(),
  checked_in: z.int().nonnegative(),
  tickets_sold: z.int().nonnegative(),
  duplicates: z.int().nonnegative(),
  invalid: z.int().nonnegative(),
  by_tier: z
    .array(z.object({ tier_name: z.string(), checked_in: z.int().nonnegative(), sold: z.int().nonnegative() }))
    .nullable()
    .transform((value) => value ?? []),
});
export type CheckInStats = z.infer<typeof CheckInStatsSchema>;
