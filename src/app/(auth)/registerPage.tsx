"use client";

import Link from "next/link";
import { type SubmitEvent, startTransition, useActionState } from "react";
import { registerAction } from "./actions";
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

export default function RegisterPage() {
  const [state, submit, pending] = useActionState(registerAction, undefined);

  // Submitting by hand (not `<form action>`) keeps what was typed when the backend refuses it.
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const confirm = form.elements.namedItem("confirm_password") as HTMLInputElement;
    const password = form.elements.namedItem("password") as HTMLInputElement;

    confirm.setCustomValidity(confirm.value === password.value ? "" : "Passwords don't match.");
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    startTransition(() => submit(formData));
  }

  return (
    <>
      <AuthHeading title="Create an account" subtitle="From world arenas to local gigs" />
      <SocialButtons />
      <OrDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        {state?.error && <FormMessage tone="error">{state.error}</FormMessage>}
        <FieldBox
          name="full_name"
          label="Name"
          placeholder="Your full name"
          autoComplete="name"
          minLength={2}
          required
        />
        <FieldBox
          name="email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
        <FieldBox
          name="phone"
          type="tel"
          label="Phone"
          placeholder="+62 812 3456 7890"
          autoComplete="tel"
          pattern="\+?[0-9 ]{8,16}"
          title="8 to 16 digits, optionally starting with +"
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordField
            name="password"
            label="Password"
            placeholder="••••••••"
            autoComplete="new-password"
            minLength={8}
            required
          />
          <PasswordField
            name="confirm_password"
            label="Confirm"
            ariaLabel="Confirm password"
            placeholder="••••••••"
            autoComplete="new-password"
            minLength={8}
            required
            onInput={(event) => event.currentTarget.setCustomValidity("")}
          />
        </div>
        <CheckboxLine name="acceptTerms" required>
          I agree to the Terms of Service and Privacy Policy
        </CheckboxLine>
        <SubmitButton disabled={pending}>{pending ? "Creating account…" : "Create account"}</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-text-muted">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-accent-lime underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
