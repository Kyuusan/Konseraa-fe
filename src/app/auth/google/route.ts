import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { baseCookie } from "@/lib/auth/session";
import { GOOGLE_NEXT_COOKIE, GOOGLE_STATE_COOKIE } from "./shared";

// "Continue with Google": a random state goes into an httpOnly cookie and to
// Google; the callback only accepts the code when both match (CSRF protection).

const UrlSchema = z.object({ url: z.url() });
const TEN_MINUTES = 10 * 60;

export async function GET(request: NextRequest) {
  const state = randomBytes(24).toString("base64url");
  const result = await apiRequest(`/auth/google/url?state=${state}`, { schema: UrlSchema });
  if (!result.ok) {
    const reason = result.status === 503 ? "google_unavailable" : "google_failed";
    return NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
  }

  const response = NextResponse.redirect(result.data.url);
  response.cookies.set(GOOGLE_STATE_COOKIE, state, { ...baseCookie, maxAge: TEN_MINUTES });
  const next = request.nextUrl.searchParams.get("next");
  if (next?.startsWith("/") && !next.startsWith("//")) {
    response.cookies.set(GOOGLE_NEXT_COOKIE, next, { ...baseCookie, maxAge: TEN_MINUTES });
  }
  return response;
}
