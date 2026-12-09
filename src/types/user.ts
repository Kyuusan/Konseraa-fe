import { z } from "zod";

export const USER_STATUSES = ["active", "suspended", "banned", "pending_verification"] as const;

export const UserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  phone: z.string(),
  status: z.enum(USER_STATUSES),
  full_name: z.string(),
  avatar_url: z.string(),
  created_at: z.iso.datetime({ offset: true }),
});
export type User = z.infer<typeof UserSchema>;

/** RBAC roles from PRD §3A. */
export const USER_ROLES = ["super_admin", "admin_event", "organizer", "customer", "gatekeeper"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * Not in spec: what the signed-in session exposes to the frontend. One login
 * serves customers, organizers and gatekeepers; roles and organizer_id decide
 * which area the user lands in and what they can open.
 */
export const SessionSchema = z.object({
  user: UserSchema,
  roles: z.array(z.enum(USER_ROLES)),
  /** The organizer profile this user owns (organizer) or works the gate for (gatekeeper). */
  organizer_id: z.uuid().nullable(),
});
export type Session = z.infer<typeof SessionSchema>;

export const ORGANIZER_VERIFICATION_STATUSES = ["pending", "in_review", "approved", "rejected"] as const;

/** models.UserProfile. Optional columns are left out of the JSON when empty. */
export const UserProfileSchema = z.object({
  id: z.uuid(),
  full_name: z.string(),
  avatar_url: z.string().optional(),
  /** Timestamp at midnight; the date part is what matters. */
  date_of_birth: z.string().optional(),
  gender: z.string().optional(),
  address_line: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  postal_code: z.string().optional(),
  country: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

/** models.UserPreference. */
export const UserPreferenceSchema = z.object({
  favorite_genres: z.array(z.string()).nullable().transform((value) => value ?? []),
  favorite_artists: z.array(z.string()).nullish().transform((value) => value ?? []),
  notify_push: z.boolean(),
  notify_email: z.boolean(),
  notify_sms: z.boolean(),
  marketing_opt_in: z.boolean(),
});
export type UserPreference = z.infer<typeof UserPreferenceSchema>;

/** models.OrganizerSummary. */
const OrganizerSummarySchema = z.object({
  id: z.uuid(),
  company_name: z.string(),
  verification_status: z.enum(ORGANIZER_VERIFICATION_STATUSES),
});

/** dto.MeResponse: GET /users/me, the signed-in account. */
export const MeSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  phone: z.string().nullable(),
  status: z.enum(USER_STATUSES),
  roles: z.array(z.enum(USER_ROLES)).nullable().transform((value) => value ?? []),
  created_at: z.iso.datetime({ offset: true }),
  profile: UserProfileSchema.nullable(),
  preferences: UserPreferenceSchema.nullable(),
  /** The organizer profile this account owns, if it applied. */
  organizer: OrganizerSummarySchema.nullable(),
  /** The organizer a gatekeeper account scans for. */
  gatekeeper_for: OrganizerSummarySchema.nullish().transform((value) => value ?? null),
  /** A gatekeeper must replace the temporary password its organizer set. */
  must_change_password: z.boolean(),
});
export type Me = z.infer<typeof MeSchema>;

/** favorite_genres of PUT /users/me/preferences (in spec); drives "Recommended for you". */
export const FavoriteGenresSchema = z.object({
  favorite_genres: z.array(z.string()).min(1, "Pick at least one genre.").max(10, "Pick up to 10 genres."),
});
export type FavoriteGenres = z.infer<typeof FavoriteGenresSchema>;

/** user_profiles.gender is a free string in the backend; these are the options offered. */
export const GENDERS = ["female", "male", "unspecified"] as const;

/** The optional user_profiles fields (backend models), edited on the profile page. */
export const PersonalInfoSchema = z.object({
  /** "YYYY-MM-DD", or "" when not given. */
  date_of_birth: z.string(),
  gender: z.enum(GENDERS),
  address_line: z.string().trim().max(200, "Keep it under 200 characters."),
  city: z.string().trim().max(80),
  province: z.string().trim().max(80),
  postal_code: z.string().trim().regex(/^(\d{5})?$/, "Indonesian postal codes have 5 digits."),
  /** ISO 3166-1 alpha-2 (the backend takes exactly 2 letters). */
  country: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use the 2-letter country code, e.g. ID.")
    .transform((value) => value.toUpperCase()),
});
export type PersonalInfo = z.infer<typeof PersonalInfoSchema>;
