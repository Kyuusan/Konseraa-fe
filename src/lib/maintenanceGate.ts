import { NextResponse, type NextRequest } from "next/server";
import { apiRequest } from "@/lib/api/client";
import { SystemStatusSchema } from "@/types/system";
import type { SessionClaims } from "@/types/auth";

// While an admin has maintenance mode on, every page except the admin area and
// sign-in shows /maintenance (PRD §3G). The backend answers 503 to non-admins
// on its own; this only spares visitors a page full of errors.

/** Read the switch at most this often; the backend caches it for 10 seconds too. */
const CHECK_MS = 15_000;
const OPEN_PATHS = ["/admin", "/login", "/auth", "/maintenance"];
const ADMIN_ROLES = new Set(["super_admin", "admin_event"]);

let cached: { on: boolean; at: number } = { on: false, at: 0 };
let checking: Promise<boolean> | null = null;

async function maintenanceOn() {
  if (Date.now() - cached.at < CHECK_MS) return cached.on;
  checking ??= apiRequest("/system/status", { schema: SystemStatusSchema })
    .then((result) => {
      // If the backend can't be reached, pages show their own errors; don't guess.
      cached = { on: result.ok ? result.data.maintenance : false, at: Date.now() };
      return cached.on;
    })
    .finally(() => {
      checking = null;
    });
  return checking;
}

const isOpenPath = (path: string) => OPEN_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/** A rewrite to /maintenance, or null when the page may load as usual. */
export async function maintenanceGate(request: NextRequest, claims: SessionClaims | null) {
  if (request.method !== "GET" || isOpenPath(request.nextUrl.pathname)) return null;
  // Claims are only read to pick the page; the backend still checks the token itself.
  if (claims?.roles.some((role) => ADMIN_ROLES.has(role))) return null;
  if (!(await maintenanceOn())) return null;
  return NextResponse.rewrite(new URL("/maintenance", request.url));
}
