import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { apiRequest } from "@/lib/api/client";
import { homeFor } from "@/lib/auth/currentUser";
import { baseCookie, decodeSessionClaims, REFRESH_COOKIE, SESSION_COOKIE, secondsUntil } from "@/lib/auth/session";
import { AuthSessionSchema } from "@/types/auth";
import { MeSchema } from "@/types/user";
import { GOOGLE_NEXT_COOKIE, GOOGLE_STATE_COOKIE } from "../shared";

function sameState(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const expected = request.cookies.get(GOOGLE_STATE_COOKIE)?.value;
  const next = request.cookies.get(GOOGLE_NEXT_COOKIE)?.value;

  const fail = (reason: string) => {
    const response = NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
    response.cookies.delete(GOOGLE_STATE_COOKIE);
    response.cookies.delete(GOOGLE_NEXT_COOKIE);
    return response;
  };

  // The person closed the Google screen or picked "Cancel".
  if (params.get("error")) return fail("google_cancelled");
  if (!code || !state || !expected || !sameState(state, expected)) return fail("google_failed");

  const result = await apiRequest("/auth/google", { method: "POST", body: { code }, schema: AuthSessionSchema });
  if (!result.ok) return fail(result.status === 403 ? "google_blocked" : "google_failed");

  const claims = decodeSessionClaims(result.data.token);
  if (!claims) return fail("google_failed");

  // A first Google sign-in has no preferences yet: finish the profile first.
  let target = next ?? homeFor(claims.roles);
  if (homeFor(claims.roles) === "/home") {
    const me = await apiRequest("/users/me", { token: result.data.token, schema: MeSchema });
    if (me.ok && !me.data.preferences) target = "/profiling";
  }
  const response = NextResponse.redirect(new URL(target, request.url));
  const session = result.data;
  response.cookies.set(SESSION_COOKIE, session.token, { ...baseCookie, maxAge: secondsUntil(session.expires_at) });
  response.cookies.set(REFRESH_COOKIE, session.refresh_token, { ...baseCookie, maxAge: secondsUntil(session.refresh_expires_at) });
  response.cookies.delete(GOOGLE_STATE_COOKIE);
  response.cookies.delete(GOOGLE_NEXT_COOKIE);
  return response;
}
