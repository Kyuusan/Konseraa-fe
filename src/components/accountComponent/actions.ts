"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken, setSession } from "@/lib/auth/session";
import { AuthSessionSchema } from "@/types/auth";
import {
  NotificationPreferencesSchema,
  PasswordChangeSchema,
  ProfileDetailsSchema,
} from "@/types/notification";
import { PersonalInfoSchema, UserPreferenceSchema } from "@/types/user";

// Account settings shared by the fan, organizer and gate profile pages.

export type AccountResult = { ok: true } | { ok: false; error?: string; errors?: Record<string, string> };

const SIGNED_OUT: AccountResult = { ok: false, error: "Your session ended. Sign in again." };
const issues = (error: z.ZodError) =>
  Object.fromEntries(error.issues.toReversed().map((issue) => [issue.path.join("."), issue.message]));
const serverError = (result: { status: number; message: string }, fallback: string) =>
  result.status === 0 || result.status === 429 || result.status >= 500 ? result.message : fallback;

/** PUT /users/me/password. The backend signs out other devices and returns a new session for this one. */
export async function changePasswordAction(input: z.input<typeof PasswordChangeSchema>): Promise<AccountResult> {
  const parsed = PasswordChangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issues(parsed.error) };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const { current_password, new_password } = parsed.data;
  const result = await apiRequest("/users/me/password", {
    method: "PUT",
    token,
    body: { current_password, new_password },
    schema: AuthSessionSchema,
  });
  if (!result.ok) {
    if (result.status === 401 && /current password/i.test(result.message)) {
      return { ok: false, errors: { current_password: "Your current password is incorrect." } };
    }
    if (/not used here/i.test(result.message)) {
      return { ok: false, errors: { new_password: "Choose a password you have not used here." } };
    }
    return { ok: false, error: serverError(result, "We couldn't update your password. Try again.") };
  }

  await setSession(result.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** PUT /users/me with only the fields given; the backend keeps the rest. */
async function updateMe(body: Record<string, string>): Promise<AccountResult> {
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;
  const result = await apiRequest("/users/me", { method: "PUT", token, body, schema: z.unknown() });
  if (!result.ok) {
    if (/phone number is already used/i.test(result.message)) {
      return { ok: false, errors: { phone: "This phone number is already used by another account." } };
    }
    return { ok: false, error: serverError(result, "We couldn't save your changes. Check them and try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateProfileDetailsAction(input: z.input<typeof ProfileDetailsSchema>): Promise<AccountResult> {
  const parsed = ProfileDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issues(parsed.error) };
  return updateMe({ full_name: parsed.data.full_name, phone: parsed.data.phone.replace(/\s+/g, "") });
}

export async function updatePersonalInfoAction(input: z.input<typeof PersonalInfoSchema>): Promise<AccountResult> {
  const parsed = PersonalInfoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issues(parsed.error) };
  const { date_of_birth, ...rest } = parsed.data;
  // "" clears an optional field; the date is only sent when given (the backend validates its format).
  return updateMe({ ...rest, ...(date_of_birth ? { date_of_birth } : {}) });
}

/**
 * PUT /users/me/preferences replaces every preference, so the current ones are
 * read first and only the given fields change.
 */
async function savePreferences(change: Partial<z.infer<typeof UserPreferenceSchema>>): Promise<AccountResult> {
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;
  const current = await apiRequest("/users/me/preferences", { token, schema: UserPreferenceSchema });
  if (!current.ok) return { ok: false, error: serverError(current, "We couldn't load your preferences. Try again.") };

  const result = await apiRequest("/users/me/preferences", {
    method: "PUT",
    token,
    body: { ...current.data, ...change },
    schema: z.unknown(),
  });
  if (!result.ok) return { ok: false, error: serverError(result, "We couldn't save your preferences. Try again.") };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveNotificationPreferencesAction(
  input: z.input<typeof NotificationPreferencesSchema>,
): Promise<AccountResult> {
  const parsed = NotificationPreferencesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Those settings couldn't be saved." };
  return savePreferences(parsed.data);
}

const ProfilingSchema = z.object({
  country: z.string().regex(/^[A-Za-z]{2}$/),
  province: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  genres: z.array(z.string().trim().min(1).max(50)).min(1).max(10),
  artists: z.array(z.string().trim().min(1).max(100)).max(20),
});

/** The first-run stepper: domicile goes to the profile, genres and artists to the preferences. */
export async function saveProfilingAction(input: z.input<typeof ProfilingSchema>): Promise<AccountResult> {
  const parsed = ProfilingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick your domicile, at least one genre and up to 20 artists." };
  const { country, province, city, genres, artists } = parsed.data;
  const profile = await updateMe({ country: country.toUpperCase(), province, city });
  if (!profile.ok) return profile;
  return savePreferences({ favorite_genres: genres, favorite_artists: artists });
}

export async function saveFavoriteGenresAction(genres: string[]): Promise<AccountResult> {
  const parsed = z.array(z.string().trim().min(1).max(50)).max(10).safeParse(genres);
  if (!parsed.success) return { ok: false, error: "Pick up to 10 genres." };
  return savePreferences({ favorite_genres: parsed.data });
}
