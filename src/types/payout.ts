import { z } from "zod";

// Mirrors the payouts table (PRD §6). The spec only has POST /admin/payouts, so the
// organizer's view of it is "not in spec". Fee and net amounts come from the backend
// (commission_settings); the frontend never computes them (rules §6).

/** payout_status in the backend. */
export const PAYOUT_STATUSES = ["scheduled", "processing", "paid", "failed", "on_hold"] as const;

export const PayoutSchema = z.object({
  id: z.uuid(),
  event_title: z.string(),
  event_ended_at: z.iso.datetime({ offset: true }),
  gross_amount: z.number().nonnegative(),
  commission_rate_percent: z.number().nonnegative(),
  commission_amount: z.number().nonnegative(),
  net_amount: z.number().nonnegative(),
  /** H+3 after the event ends (PRD §9.2). */
  scheduled_at: z.iso.datetime({ offset: true }),
  paid_at: z.iso.datetime({ offset: true }).nullable(),
  status: z.enum(PAYOUT_STATUSES),
  /** Sales are still open, so the amounts can still change. */
  is_estimate: z.boolean(),
});
export type Payout = z.infer<typeof PayoutSchema>;

/** Not in spec: where payouts are sent (agreed gap: bank account). */
export const PayoutAccountSchema = z.object({
  bank_name: z.string(),
  account_holder: z.string(),
  account_number_last4: z.string().length(4),
});
export type PayoutAccount = z.infer<typeof PayoutAccountSchema>;

export const PayoutSummarySchema = z.object({
  upcoming_total: z.number().nonnegative(),
  paid_total: z.number().nonnegative(),
  next_payout_at: z.iso.datetime({ offset: true }).nullable(),
  fees_total: z.number().nonnegative(),
});
export type PayoutSummary = z.infer<typeof PayoutSummarySchema>;

/** Body of PUT /organizer/payout-account; the backend checks the same limits again. */
export const PayoutAccountFormSchema = z.object({
  bank_name: z.string().trim().min(2, "Enter the bank name.").max(100, "Use at most 100 characters."),
  account_holder: z
    .string()
    .trim()
    .min(2, "Enter the name on the account.")
    .max(150, "Use at most 150 characters."),
  account_number: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^\d{6,30}$/, "Enter 6 to 30 digits.")),
});
export type PayoutAccountForm = z.input<typeof PayoutAccountFormSchema>;

/** Status changes the backend allows (paid is final); only used to offer the right choices. */
export const PAYOUT_MOVES: Record<(typeof PAYOUT_STATUSES)[number], readonly (typeof PAYOUT_STATUSES)[number][]> = {
  scheduled: ["processing", "paid", "on_hold"],
  processing: ["paid", "failed", "on_hold"],
  on_hold: ["scheduled", "processing"],
  failed: ["scheduled", "processing"],
  paid: [],
};

/** Body of PUT /admin/payouts/{id}: marking a payout paid needs the bank transfer reference. */
export const PayoutStatusChangeSchema = z
  .object({
    status: z.enum(PAYOUT_STATUSES),
    bank_reference: z.string().trim().max(150, "Use at most 150 characters.").optional(),
  })
  .refine((change) => change.status !== "paid" || Boolean(change.bank_reference), {
    path: ["bank_reference"],
    message: "Enter the bank transfer reference.",
  });
export type PayoutStatusChange = z.input<typeof PayoutStatusChangeSchema>;
