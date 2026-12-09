import { z } from "zod";
import { ProfileDetailsSchema } from "./notification";
import { USER_ROLES, USER_STATUSES } from "./user";

// Shapes of the backend's /auth endpoints (konsera-backend internal/DTO/user).

/** Body of POST /auth/register, plus the UI-only confirmation. */
export const RegisterFormSchema = ProfileDetailsSchema.extend({
  email: z.email("Enter a valid email."),
  /** min=8 in the backend binding. */
  password: z.string().min(8, "Use at least 8 characters."),
  confirm_password: z.string(),
}).refine((value) => value.confirm_password === value.password, {
  path: ["confirm_password"],
  message: "The passwords do not match.",
});
export type RegisterForm = z.infer<typeof RegisterFormSchema>;

/** Body of POST /auth/login. The backend accepts an email only, not a phone number. */
export const LoginFormSchema = z.object({
  email: z.email("Enter the email you signed up with."),
  password: z.string().min(1, "Enter your password."),
});
export type LoginForm = z.infer<typeof LoginFormSchema>;

export const OTP_LENGTH = 6;

/** The code typed on /verify-otp; POST /auth/verify-otp takes it as an integer. */
export const OtpFormSchema = z.object({
  code: z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code.`),
});

/** UserResponse: what register and login return about the account. */
export const AuthUserSchema = z.object({
  id: z.uuid(),
  /** user_profiles.id: the key for verify-otp and resend-otp. */
  profile_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  phone: z.string().nullish(),
  status: z.enum(USER_STATUSES),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

/** dto.Session: what login, refresh and a password change return. */
export const AuthSessionSchema = z.object({
  /** Access token, 15 minutes. */
  token: z.string().min(1),
  expires_at: z.iso.datetime({ offset: true }),
  /** Rotates on every refresh; the old one stops working. */
  refresh_token: z.string().min(1),
  refresh_expires_at: z.iso.datetime({ offset: true }),
  user: AuthUserSchema,
});
export type AuthSession = z.infer<typeof AuthSessionSchema>;

/** JWTClaims signed by the backend (HS256, 15 minutes). Read only to route the user; the backend verifies it. */
export const SessionClaimsSchema = z.object({
  user_id: z.uuid(),
  name: z.string().optional(),
  email: z.string().optional(),
  roles: z.array(z.enum(USER_ROLES)).default([]),
  exp: z.number(),
});
export type SessionClaims = z.infer<typeof SessionClaimsSchema>;

// Bodies of POST /auth/forgot-password and POST /auth/reset-password. The
// confirmation field is UI-only and is not sent.

export const ForgotPasswordSchema = z.object({
  email: z.email("Enter the email you signed up with."),
});
export type ForgotPassword = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z
  .object({
    token: z.string().min(1),
    /** minLength 8, as in POST /auth/register. */
    new_password: z.string().min(8, "Use at least 8 characters."),
    confirm_password: z.string(),
  })
  .refine((value) => value.confirm_password === value.new_password, {
    path: ["confirm_password"],
    message: "The passwords do not match.",
  });
export type ResetPassword = z.infer<typeof ResetPasswordSchema>;
