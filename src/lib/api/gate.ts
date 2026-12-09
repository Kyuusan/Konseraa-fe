import "server-only";
import { toGateSession } from "@/components/gateComponent/gateSessions";
import { requireToken } from "@/lib/auth/currentUser";
import { CheckInSchema, CheckInStatsSchema, GatekeeperSchema, GateSessionApiSchema } from "@/types/gatekeeper";
import { apiRequest } from "./client";

/** GET /organizer/gatekeepers: the signed-in organizer's gate accounts. */
export async function getGatekeepers() {
  const result = await apiRequest("/organizer/gatekeepers", {
    token: await requireToken(),
    schema: GatekeeperSchema.array().nullable(),
  });
  return result.ok ? (result.data ?? []) : [];
}

/** Sessions the signed-in gatekeeper may scan for, soonest first. */
export async function getGateSessions() {
  const result = await apiRequest("/gate/sessions", {
    token: await requireToken(),
    schema: GateSessionApiSchema.array().nullable(),
  });
  if (!result.ok) return [];
  return (result.data ?? [])
    .map(toGateSession)
    .toSorted((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
}

export async function getCheckInStats(sessionId: string) {
  const result = await apiRequest(`/gate/sessions/${encodeURIComponent(sessionId)}/stats`, {
    token: await requireToken(),
    schema: CheckInStatsSchema,
  });
  return result.ok ? result.data : null;
}

export async function getCheckInLogs(sessionId: string, limit = 50) {
  const result = await apiRequest(`/gate/sessions/${encodeURIComponent(sessionId)}/check-ins?limit=${limit}`, {
    token: await requireToken(),
    schema: CheckInSchema.array().nullable(),
  });
  return result.ok ? (result.data ?? []) : [];
}
