import "server-only";
import { z } from "zod";
import { requireToken } from "@/lib/auth/currentUser";
import { DailySalesSchema, EventAnalyticsSchema, TierSalesSchema } from "@/types/analytics";
import { OrganizerSaleSchema } from "@/types/organizer";
import { PayoutAccountSchema, PayoutSchema, PayoutSummarySchema } from "@/types/payout";
import { apiRequest } from "./client";

// models/insight_model.go: every amount is computed by the backend; the screens only show them.

const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullable()
    .transform((value) => value ?? []);

const DashboardSchema = z.object({
  tickets_sold: z.int().nonnegative(),
  gross_revenue: z.number(),
  month_gross: z.number(),
  month_change_percent: z.int(),
  sales_by_month: list(z.object({ month: z.string(), gross: z.number() })),
  recent_sales: list(OrganizerSaleSchema),
});

/** GET /organizer/dashboard. */
export async function getOrganizerDashboard() {
  const result = await apiRequest("/organizer/dashboard", { token: await requireToken(), schema: DashboardSchema });
  return result.ok ? result.data : null;
}

const AnalyticsApiSchema = EventAnalyticsSchema.extend({
  daily: list(DailySalesSchema),
  tiers: list(TierSalesSchema),
});

/** GET /organizer/events/{key}/analytics: sales of the last `days` days, tiers and arrivals. */
export async function getEventAnalytics(eventKey: string, days: number) {
  const result = await apiRequest(`/organizer/events/${encodeURIComponent(eventKey)}/analytics?days=${days}`, {
    token: await requireToken(),
    schema: AnalyticsApiSchema,
  });
  return result.ok ? result.data : null;
}

const PayoutsSchema = z.object({
  summary: PayoutSummarySchema,
  account: PayoutAccountSchema.nullable(),
  payouts: list(PayoutSchema),
});

/** GET /organizer/payouts: payouts per event, their summary and the bank account. */
export async function getOrganizerPayouts() {
  const result = await apiRequest("/organizer/payouts", { token: await requireToken(), schema: PayoutsSchema });
  return result.ok ? result.data : null;
}
