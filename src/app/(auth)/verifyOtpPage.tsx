"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import Link from "next/link";
import { type SubmitEvent, startTransition, useActionState, useEffect, useState } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { OTP_LENGTH } from "@/types/auth";
import { resendOtpAction, verifyOtpAction } from "./actions";
import { AuthHeading, FormMessage, SubmitButton } from "./authUi";

const RESEND_SECONDS = 60;

const SLOT =
  "h-14 flex-1 rounded-[10px] border border-text-primary/12 bg-bg-surface-2 font-heading text-2xl font-semibold first:rounded-l-[10px] first:border-l last:rounded-r-[10px] data-[active=true]:border-accent-pink data-[active=true]:ring-1 data-[active=true]:ring-accent-pink sm:h-16 dark:bg-bg-surface-2";

const linkClass = "font-medium text-accent-lime underline-offset-4 hover:underline";

export default function VerifyOtpPage({ email, hasPendingSignup }: { email?: string; hasPendingSignup: boolean }) {
  const [code, setCode] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [verifyState, verify, verifying] = useActionState(verifyOtpAction, undefined);
  const [resendState, resend, resending] = useActionState(resendOtpAction, undefined);
  const isComplete = code.length === OTP_LENGTH;

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // The profile id from sign-up lives in a short-lived cookie; without it the code cannot be checked.
  if (!hasPendingSignup) {
    return (
      <>
        <AuthHeading title="This sign-up has expired" subtitle="Create your account again and we'll send you a new code." />
        <p className="mt-10 text-center text-sm text-text-muted">
          <Link href="/register" className={linkClass}>
            Back to sign up
          </Link>
        </p>
      </>
    );
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isComplete) return;
    const formData = new FormData();
    formData.set("code", code);
    if (email) formData.set("email", email);
    startTransition(() => verify(formData));
  }

  function handleResend() {
    setCode("");
    setSecondsLeft(RESEND_SECONDS);
    startTransition(() => resend());
  }

  const message = verifyState?.error ?? resendState?.error;

  return (
    <>
      <AuthHeading
        title="Verify your email"
        subtitle={
          <>
            Enter the {OTP_LENGTH}-digit code we sent to{" "}
            <span className="font-semibold text-text-primary">{email ?? "your email"}</span>
          </>
        }
      />

      <form onSubmit={handleSubmit} className="mt-10 space-y-6">
        {message && <FormMessage tone="error">{message}</FormMessage>}
        {!message && resendState?.notice && <FormMessage tone="notice">{resendState.notice}</FormMessage>}
        <InputOTP
          maxLength={OTP_LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          value={code}
          onChange={setCode}
          autoFocus
          aria-label="Verification code"
          containerClassName="w-full"
        >
          <InputOTPGroup className="grid w-full grid-cols-6 gap-2 sm:gap-3">
            {Array.from({ length: OTP_LENGTH }, (_, index) => (
              <InputOTPSlot key={index} index={index} className={SLOT} />
            ))}
          </InputOTPGroup>
        </InputOTP>

        <SubmitButton disabled={!isComplete || verifying}>{verifying ? "Verifying…" : "Verify"}</SubmitButton>
      </form>

      <div className="mt-6 space-y-2 text-center text-sm text-text-muted">
        <p aria-live="polite">
          Didn&apos;t get the code?{" "}
          {secondsLeft > 0 ? (
            <span className="font-medium text-text-primary">Resend in {secondsLeft}s</span>
          ) : (
            <Button
              variant="link"
              hoverScale={1}
              onClick={handleResend}
              disabled={resending}
              className="h-auto p-0 font-medium text-accent-lime"
            >
              Resend code
            </Button>
          )}
        </p>
        <p>
          Wrong email?{" "}
          <Link href="/register" className={linkClass}>
            Change it
          </Link>
        </p>
      </div>
    </>
  );
}
