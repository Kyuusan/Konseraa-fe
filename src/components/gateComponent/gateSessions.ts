import { formatDate, formatTime } from "@/lib/format";
import type { GateSessionApiSchema } from "@/types/gatekeeper";
import type { z } from "zod";

/** A session as the gate screens use it: backend gate hours plus a ready-made label. */
export interface GateSession {
  id: string;
  event_title: string;
  session_name: string;
  venue_name: string;
  time_zone: string;
  start_at: string;
  /** "Fri, 12 Dec 2026 · 8:00 PM WIB" in venue time. */
  when: string;
  gate_opens_at: string;
  gate_closes_at: string;
}

export function toGateSession(session: z.infer<typeof GateSessionApiSchema>): GateSession {
  const zone = session.venue_timezone;
  return {
    id: session.id,
    event_title: session.event_title,
    session_name: session.session_name ?? "Main show",
    venue_name: session.venue_name,
    time_zone: zone,
    start_at: session.start_at,
    when: `${formatDate(session.start_at, zone)} · ${formatTime(session.start_at, zone)}`,
    gate_opens_at: session.gate_open_at,
    gate_closes_at: session.gate_close_at,
  };
}
