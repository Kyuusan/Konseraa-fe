import "server-only";
import { cookies } from "next/headers";
import { type AuthSession, type SessionClaims, SessionClaimsSchema } from "@/types/auth";

// The backend's tokens live in httpOnly cookies (rules §8.4: never in localStorage).
// Server code forwards the access token as `Authorization: Bearer`; src/proxy.ts swaps
// an expired one for a new pair with the refresh token before the page renders.

export const SESSION_COOKIE = "konsera-session";
export const REFRESH_COOKIE = "konsera-refresh";
/** user_profiles.id between sign-up and email verification. */
const PENDING_SIGNUP_COOKIE = "konsera-pending-signup";
const PENDING_SIGNUP_SECONDS = 30 * 60;

export const baseCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

/** Reads the claims without checking the signature: only for routing. The backend verifies every request. */
export function decodeSessionClaims(token: string): SessionClaims | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const parsed = SessionClaimsSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const secondsUntil = (iso: string) => Math.max(Math.floor((Date.parse(iso) - Date.now()) / 1000), 0);

/** Stores the pair from login, refresh or a password change. */
export async function setSession(session: AuthSession) {
  const store = await cookies();
  store.set(SESSION_COOKIE, session.token, { ...baseCookie, maxAge: secondsUntil(session.expires_at) });
  store.set(REFRESH_COOKIE, session.refresh_token, { ...baseCookie, maxAge: secondsUntil(session.refresh_expires_at) });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(REFRESH_COOKIE);
}

export async function getAccessToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function getRefreshToken() {
  return (await cookies()).get(REFRESH_COOKIE)?.value ?? null;
}

export async function setPendingSignup(profileId: string) {
  (await cookies()).set(PENDING_SIGNUP_COOKIE, profileId, { ...baseCookie, maxAge: PENDING_SIGNUP_SECONDS });
}

export async function getPendingSignup() {
  return (await cookies()).get(PENDING_SIGNUP_COOKIE)?.value ?? null;
}

export async function clearPendingSignup() {
  (await cookies()).delete(PENDING_SIGNUP_COOKIE);
}
