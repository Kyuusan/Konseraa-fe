import { getGateSessions } from "@/lib/api/gate";

/**
 * The gatekeeper's sessions and the one picked in `?session=`. Without a valid
 * choice, the next session that has not closed yet is used (or the last one).
 */
export async function resolveGateSession(requested: string | undefined) {
  const sessions = await getGateSessions();
  const now = Date.now();
  const session =
    sessions.find((item) => item.id === requested) ??
    sessions.find((item) => Date.parse(item.gate_closes_at) >= now) ??
    sessions.at(-1);
  return { sessions, session };
}
