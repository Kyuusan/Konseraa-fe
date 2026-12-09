"use client";

import Link from "next/link";
import { type SubmitEvent, startTransition, useActionState, useEffect, useState } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { ForgotPasswordSchema } from "@/types/auth";
import { forgotPasswordAction, type ForgotPasswordState } from "./actions";
import { AuthHeading, FieldBox, SubmitButton } from "./authUi";

const RESEND_SECONDS = 60;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [localError, setLocalError] = useState<string>();
  const [secondsLeft, setSecondsLeft] = useState(0);
  /** Cleared by "Use another one" without waiting for the server. */
  const [editing, setEditing] = useState(false);

  const [state, submit, pending] = useActionState(
    async (previous: ForgotPasswordState, formData: FormData) => {
      const next = await forgotPasswordAction(previous, formData);
      if (next?.sentTo) setSecondsLeft(RESEND_SECONDS);
      setEditing(false);
      return next;
    },
    undefined,
  );

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  function send(address: string) {
    const formData = new FormData();
    formData.set("email", address);
    startTransition(() => submit(formData));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = ForgotPasswordSchema.safeParse({ email });
    if (!result.success) {
      setLocalError(result.error.issues[0]?.message);
      return;
    }
    setLocalError(undefined);
    send(result.data.email);
  }

  const sentTo = editing ? null : (state?.sentTo ?? null);
  const error = localError ?? (editing ? undefined : state?.error);

  if (sentTo) {
    return (
      <>
        <AuthHeading
          title="Check your inbox"
          subtitle={
            <>
              If an account exists for <span className="font-semibold text-text-primary">{sentTo}</span>, we sent a link to
              set a new password. It works once and expires soon.
            </>
          }
        />

        <div className="mt-8 space-y-2 text-center text-sm text-text-muted">
          <p aria-live="polite">
            Didn&apos;t get it? Check your spam folder or{" "}
            {secondsLeft > 0 || pending ? (
              <span className="font-medium text-text-primary">
                {pending ? "sending…" : `send again in ${secondsLeft}s`}
              </span>
            ) : (
              <Button
                variant="link"
                hoverScale={1}
                onClick={() => send(sentTo)}
                className="h-auto p-0 font-medium text-accent-lime"
              >
                send it again
              </Button>
            )}
          </p>
          <p>
            Wrong email?{" "}
            <Button variant="link" hoverScale={1} onClick={() => setEditing(true)} className="h-auto p-0 font-medium text-accent-lime">
              Use another one
            </Button>
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Forgot your password?" subtitle="Enter your email and we'll send you a link to set a new one." />

      <form onSubmit={handleSubmit} noValidate className="mt-10 space-y-4">
        <FieldBox
          name="email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setLocalError(undefined);
            // Typing again hides the server's last answer.
            setEditing(true);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "email-error" : undefined}
        />
        {error && (
          <p id="email-error" className="text-sm text-danger">
            {error}
          </p>
        )}
        <SubmitButton disabled={pending}>{pending ? "Sending…" : "Send reset link"}</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-accent-lime underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
