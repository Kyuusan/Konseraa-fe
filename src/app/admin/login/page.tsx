"use client";

import { type SubmitEvent, startTransition, useActionState, useState } from "react";
import { loginAction } from "@/app/(auth)/actions";
import { AuthHeading, FieldBox, FormMessage, PasswordField, SubmitButton } from "@/app/(auth)/authUi";
import { Button } from "@/components/animate-ui/components/buttons/button";

export default function Page() {
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [state, submit, pending] = useActionState(loginAction, undefined);

  // Submitting by hand (not `<form action>`) keeps the email typed when the backend refuses it.
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => submit(formData));
  }

  return (
    <>
      <AuthHeading title="Admin sign in" subtitle="For Konsera staff only" />

      <form onSubmit={handleSubmit} className="mt-10 space-y-4">
        {state?.error && <FormMessage tone="error">{state.error}</FormMessage>}
        <input type="hidden" name="scope" value="admin" />
        <FieldBox
          name="email"
          type="email"
          label="Email"
          placeholder="admin@example.com"
          autoComplete="username"
          required
        />
        <PasswordField
          name="password"
          label="Password"
          placeholder="••••••••"
          autoComplete="current-password"
          required
        />
        <SubmitButton disabled={pending}>{pending ? "Signing in…" : "Sign in"}</SubmitButton>
      </form>

      <div className="mt-6 text-center text-sm">
        <Button
          variant="link"
          hoverScale={1}
          onClick={() => setShowForgotInfo(true)}
          className="h-auto p-0 font-medium text-accent-lime"
        >
          Forgot password?
        </Button>
        {showForgotInfo && (
          <p role="status" className="mt-2 text-text-primary">
            Contact the Super Admin to reset your password.
          </p>
        )}
      </div>
    </>
  );
}
