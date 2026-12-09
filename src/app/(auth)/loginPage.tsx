"use client";

import Link from "next/link";
import { type SubmitEvent, startTransition, useActionState } from "react";
import { loginAction } from "./actions";
import {
  AuthHeading,
  CheckboxLine,
  FieldBox,
  FormMessage,
  OrDivider,
  PasswordField,
  SocialButtons,
  SubmitButton,
} from "./authUi";

type LoginPageProps = {
  /** Set after email verification, so the first sign-in explains itself. */
  verified?: boolean;
  email?: string;
  /** Where to go after signing in (same-site paths only; checked again on the server). */
  next?: string;
  /** Set by the Google sign-in route when it sends the visitor back here. */
  error?: string;
};

const GOOGLE_ERRORS: Record<string, string> = {
  google_unavailable: "Google sign-in is not set up yet. Sign in with your email instead.",
  google_cancelled: "Google sign-in was cancelled.",
  google_blocked: "This account can't sign in. Contact support.",
  google_failed: "We couldn't sign you in with Google. Try again.",
};

export default function LoginPage({ verified, email, next, error }: LoginPageProps) {
  const googleError = error ? GOOGLE_ERRORS[error] : undefined;
  const [state, submit, pending] = useActionState(loginAction, undefined);

  // Submitting by hand (not `<form action>`) keeps the email typed when the backend refuses it.
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => submit(formData));
  }

  return (
    <>
      <AuthHeading title="Welcome back" subtitle="Your next show is waiting" />
      <SocialButtons next={next} />
      <OrDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        {(state?.error ?? googleError) ? (
          <FormMessage tone="error">{state?.error ?? googleError}</FormMessage>
        ) : (
          verified && <FormMessage tone="notice">Your email is verified. Sign in to finish setting up your account.</FormMessage>
        )}
        {next && <input type="hidden" name="next" value={next} />}
        <FieldBox
          name="email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          autoComplete="username"
          defaultValue={email}
          required
        />
        <PasswordField
          name="password"
          label="Password"
          placeholder="••••••••"
          autoComplete="current-password"
          required
        />
        <div className="flex items-center justify-between gap-3">
          <CheckboxLine name="remember">Remember me</CheckboxLine>
          <Link href="/forgot-password" className="shrink-0 text-sm font-medium text-accent-lime underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>
        <SubmitButton disabled={pending}>{pending ? "Signing in…" : "Sign in"}</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-text-muted">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-medium text-accent-lime underline-offset-4 hover:underline"
        >
          Create one
        </Link>
      </p>
    </>
  );
}
