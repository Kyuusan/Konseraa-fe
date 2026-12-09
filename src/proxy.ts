import { type NextRequest, NextResponse } from "next/server";
import { apiRequest } from "@/lib/api/client";
import { baseCookie, decodeSessionClaims, REFRESH_COOKIE, SESSION_COOKIE } from "@/lib/auth/session";
import { maintenanceGate } from "@/lib/maintenanceGate";
import { type AuthSession, AuthSessionSchema } from "@/types/auth";

// Keeps the 15-minute access token fresh: before a page or Server Action runs, an
// expired (or nearly expired) token is swapped for a new pair with the refresh
// token, so server code always finds a usable token in the cookie.

/** Refresh this long before the token actually expires. */
const EARLY_SECONDS = 30;

type RefreshOutcome = { session: AuthSession } | { rejected: true } | { failed: true };

/**
 * The backend rotates refresh tokens and rejects the old one. A page load fires
 * several requests at once (prefetches, actions), so share one refresh per token
 * and hand its result to the others for a short while.
 */
const inFlight = new Map<string, Promise<RefreshOutcome>>();
const SHARE_MS = 30_000;

function refreshOnce(refreshToken: string) {
  const existing = inFlight.get(refreshToken);
  if (existing) return existing;

  const pending = apiRequest("/auth/refresh", {
    method: "POST",
    body: { refresh_token: refreshToken },
    schema: AuthSessionSchema,
  }).then((result): RefreshOutcome => {
    if (result.ok) return { session: result.data };
    // 401: the token is unknown, expired or already used. Anything else is a temporary failure.
    return result.status === 401 || result.status === 400 ? { rejected: true } : { failed: true };
  });
  inFlight.set(refreshToken, pending);
  setTimeout(() => inFlight.delete(refreshToken), SHARE_MS);
  return pending;
}

const secondsUntil = (iso: string) => Math.max(Math.floor((Date.parse(iso) - Date.now()) / 1000), 0);

/** Pages that need an account; visitors are sent to sign in and brought back. */
const SIGNED_IN_ONLY = [
  "/profiling",
  "/tickets",
  "/orders",
  "/saved",
  "/profile",
  "/notifications",
  "/checkout",
  "/payment",
  "/organizer",
  "/gate",
];
const needsAccount = (path: string) => SIGNED_IN_ONLY.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

function toSignIn(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const url = new URL("/login", request.url);
  url.searchParams.set("next", `${pathname}${search}`);
  const response = NextResponse.redirect(url);
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  return response;
}

export async function proxy(request: NextRequest) {
  const access = request.cookies.get(SESSION_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  // Server Actions post to the page they live on; let them answer for themselves.
  const isPageView = request.method === "GET" && needsAccount(request.nextUrl.pathname);

  const claims = access ? decodeSessionClaims(access) : null;
  const paused = await maintenanceGate(request, claims);
  if (paused) return paused;
  if (claims && claims.exp - Date.now() / 1000 > EARLY_SECONDS) return NextResponse.next();
  // Past this point the access token is missing or expired.
  if (!refresh) return isPageView ? toSignIn(request) : NextResponse.next();

  const outcome = await refreshOnce(refresh);
  if ("failed" in outcome) return NextResponse.next();

  if ("rejected" in outcome) {
    if (isPageView) return toSignIn(request);
    request.cookies.delete(SESSION_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.cookies.delete(SESSION_COOKIE);
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }

  const { session } = outcome;
  // The page rendering this request reads the new token from the request cookies.
  request.cookies.set(SESSION_COOKIE, session.token);
  request.cookies.set(REFRESH_COOKIE, session.refresh_token);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(SESSION_COOKIE, session.token, { ...baseCookie, maxAge: secondsUntil(session.expires_at) });
  response.cookies.set(REFRESH_COOKIE, session.refresh_token, {
    ...baseCookie,
    maxAge: secondsUntil(session.refresh_expires_at),
  });
  return response;
}

export const config = {
  matcher: [
    // Pages and Server Actions only: not build assets, images or files in public/.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico|woff2?|ttf|otf|mp3)$).*)",
  ],
};
