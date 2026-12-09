"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { homeFor } from "@/lib/auth/currentUser";
import {
  clearPendingSignup,
  decodeSessionClaims,
  getPendingSignup,
  setPendingSignup,
  setSession,
} from "@/lib/auth/session";
import {
  AuthSessionSchema,
  AuthUserSchema,
  ForgotPasswordSchema,
  LoginFormSchema,
  OtpFormSchema,
  RegisterFormSchema,
  ResetPasswordSchema,
} from "@/types/auth";

/** What a form shows after its action: the error to read, if any. */
export type AuthFormState = { error?: string; notice?: string } | undefined;

const field = (formData: FormData, name: string) => String(formData.get(name) ?? "");
const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Check the form and try again.";

/**
 * The backend answers with free-text messages (400 for almost everything). Known
 * ones become friendlier copy; the rest fall back to a generic line so internal
 * details never reach the screen.
 */
function friendly(result: { status: number; message: string }, known: [RegExp, string][], fallback: string) {
  // 0 = unreachable, 429 = rate limited, 5xx = our side: the API client already wrote copy for these.
  if (result.status === 0 || result.status === 429 || result.status >= 500) return result.message;
  const match = known.find(([pattern]) => pattern.test(result.message));
  if (match) return match[1];
  console.error(`[auth] unmapped backend message: ${result.message}`);
  return fallback;
}
const EMAIL_FAILED = /send (verification email|login notification)|failed to send/i;

export async function registerAction(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = RegisterFormSchema.safeParse({
    full_name: field(formData, "full_name"),
    email: field(formData, "email"),
    phone: field(formData, "phone"),
    password: field(formData, "password"),
    confirm_password: field(formData, "confirm_password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { full_name, email, phone, password } = parsed.data;
  const result = await apiRequest("/auth/register", {
    method: "POST",
    body: { full_name, email, phone: phone.replace(/\s+/g, ""), password },
    schema: AuthUserSchema,
  });
  if (!result.ok) {
    return {
      error: friendly(
        result,
        [
          [/email already exists/i, "An account with this email already exists. Sign in instead."],
          [/phone number already exists/i, "This phone number is already used by another account."],
          [EMAIL_FAILED, "We couldn't send the verification email. Check the address and try again."],
        ],
        "We couldn't create your account. Try again in a moment.",
      ),
    };
  }

  await setPendingSignup(result.data.profile_id);
  redirect(`/verify-otp?email=${encodeURIComponent(result.data.email)}`);
}

export async function verifyOtpAction(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = OtpFormSchema.safeParse({ code: field(formData, "code") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const profileId = await getPendingSignup();
  if (!profileId) return { error: "This sign-up has expired. Create your account again." };

  const result = await apiRequest("/auth/verify-otp", {
    method: "POST",
    body: { profile_id: profileId, code: Number(parsed.data.code) },
    schema: z.unknown(),
  });
  if (!result.ok) {
    return {
      error: friendly(
        result,
        [
          [/invalid or expired otp/i, "That code is wrong or has expired. Check the email or ask for a new code."],
        ],
        "We couldn't verify the code. Try again in a moment.",
      ),
    };
  }

  await clearPendingSignup();
  const email = field(formData, "email");
  // The backend does not sign the user in on verification, so they sign in once and then pick their taste.
  redirect(`/login?verified=1&next=/profiling${email ? `&email=${encodeURIComponent(email)}` : ""}`);
}

export async function resendOtpAction(): Promise<AuthFormState> {
  const profileId = await getPendingSignup();
  if (!profileId) return { error: "This sign-up has expired. Create your account again." };

  const result = await apiRequest("/auth/resend-otp", {
    method: "POST",
    body: { profile_id: profileId },
    schema: z.unknown(),
  });
  if (!result.ok) {
    return {
      error: friendly(
        result,
        [
          [/already active/i, "This email is already verified. Sign in instead."],
          [EMAIL_FAILED, "We couldn't send a new code. Try again in a moment."],
        ],
        "We couldn't send a new code. Try again in a moment.",
      ),
    };
  }
  return { notice: "We sent a new code. It works for 5 minutes." };
}

/** Only same-site paths, so the `next` parameter cannot send the user to another origin. */
const safeNext = (value: string) => (value.startsWith("/") && !value.startsWith("//") ? value : null);

export async function loginAction(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = LoginFormSchema.safeParse({ email: field(formData, "email"), password: field(formData, "password") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const result = await apiRequest("/auth/login", { method: "POST", body: parsed.data, schema: AuthSessionSchema });
  if (!result.ok) {
    return {
      error: friendly(
        result,
        [
          // "Invalid request" is the backend's answer to a password under 8 characters.
          [/invalid email or password|invalid request/i, "The email or password is incorrect."],
          [/not active yet/i, "Verify your email first. Use the code we sent when you signed up."],
          [EMAIL_FAILED, "We couldn't finish signing you in. Try again in a moment."],
        ],
        "We couldn't sign you in. Try again in a moment.",
      ),
    };
  }

  const claims = decodeSessionClaims(result.data.token);
  if (!claims) {
    console.error("[auth] login returned a token without readable claims");
    return { error: "We couldn't sign you in. Try again in a moment." };
  }

  const home = homeFor(claims.roles);
  // /admin/login is for staff only; other accounts sign in on /login.
  if (field(formData, "scope") === "admin" && home !== "/admin/dashboard") {
    // Revoke the session the backend just opened instead of leaving it unused.
    await apiRequest("/auth/logout", {
      method: "POST",
      body: { refresh_token: result.data.refresh_token },
      schema: z.unknown(),
    });
    return { error: "This account doesn't have staff access. Sign in on the main sign-in page instead." };
  }

  await setSession(result.data);
  redirect(safeNext(field(formData, "next")) ?? home);
}

export type ForgotPasswordState = { error?: string; sentTo?: string } | undefined;

export async function forgotPasswordAction(_state: ForgotPasswordState, formData: FormData): Promise<ForgotPasswordState> {
  const parsed = ForgotPasswordSchema.safeParse({ email: field(formData, "email") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  // The backend answers the same whether or not the account exists, so emails can't be probed.
  const result = await apiRequest("/auth/forgot-password", { method: "POST", body: parsed.data, schema: z.unknown() });
  if (!result.ok) return { error: friendly(result, [], "We couldn't send the link. Try again in a moment.") };
  return { sentTo: parsed.data.email };
}

export type ResetPasswordState = { errors?: Record<string, string>; error?: string; done?: boolean } | undefined;

export async function resetPasswordAction(_state: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const parsed = ResetPasswordSchema.safeParse({
    token: field(formData, "token"),
    new_password: field(formData, "new_password"),
    confirm_password: field(formData, "confirm_password"),
  });
  if (!parsed.success) {
    return {
      errors: Object.fromEntries(parsed.error.issues.toReversed().map((issue) => [issue.path.join("."), issue.message])),
    };
  }

  const { token, new_password } = parsed.data;
  const result = await apiRequest("/auth/reset-password", {
    method: "POST",
    body: { token, new_password },
    schema: z.unknown(),
  });
  if (!result.ok) {
    return {
      error: friendly(
        result,
        [
          [/reset link is invalid|has expired/i, "This link has expired or was already used. Ask for a new one."],
          [/not used here/i, "Choose a password you haven't used here before."],
        ],
        "We couldn't update your password. Try again in a moment.",
      ),
    };
  }
  return { done: true };
}
