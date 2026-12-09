"use client";

import { Landmark } from "lucide-react";
import { type SubmitEvent, useState, useTransition } from "react";
import { savePayoutAccountAction } from "@/app/(main)/organizer/payouts/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/animate-ui/components/radix/dialog";
import { Input } from "@/components/ui/input";
import { type PayoutAccount, type PayoutAccountForm, PayoutAccountFormSchema } from "@/types/payout";
import { FormField } from "../onboarding/formField";

const FIELDS = [
  { key: "bank_name", label: "Bank", hint: "e.g. BCA, Mandiri, BNI or BRI.", autoComplete: "off" },
  { key: "account_holder", label: "Account holder", hint: "Exactly as the bank has it.", autoComplete: "name" },
  { key: "account_number", label: "Account number", hint: "Digits only, 6 to 30.", autoComplete: "off" },
] as const;

export function PayoutAccountDialog({ account }: { account: PayoutAccount | null }) {
  const [open, setOpen] = useState(false);
  const [pending, startSaving] = useTransition();
  const [values, setValues] = useState<PayoutAccountForm>({ bank_name: "", account_holder: "", account_number: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleOpenChange(next: boolean) {
    // The full number is never sent back, so it is always typed again.
    if (next) {
      setValues({ bank_name: account?.bank_name ?? "", account_holder: account?.account_holder ?? "", account_number: "" });
      setErrors({});
    }
    setOpen(next);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = PayoutAccountFormSchema.safeParse(values);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.toReversed().map((issue) => [issue.path.join("."), issue.message])));
      return;
    }
    setErrors({});
    startSaving(async () => {
      const answer = await savePayoutAccountAction(result.data);
      if (!answer.ok) {
        setErrors({ form: answer.error });
        return;
      }
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" hoverScale={1.02} className="mt-4 h-10 rounded-full px-4 font-semibold">
          <Landmark aria-hidden="true" />
          {account ? "Change bank account" : "Add bank account"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-[20px] border-text-primary/10 bg-bg-surface p-6 sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-2xl">{account ? "Change bank account" : "Add bank account"}</DialogTitle>
          <DialogDescription className="text-text-primary/70">
            Payouts are sent here. Upcoming payouts use the new account; ones already paid don&apos;t change.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {FIELDS.map((field) => (
            <FormField key={field.key} id={`payout-${field.key}`} label={field.label} hint={field.hint} error={errors[field.key]}>
              <Input
                id={`payout-${field.key}`}
                value={values[field.key]}
                onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                aria-invalid={errors[field.key] ? true : undefined}
                aria-describedby={errors[field.key] ? `payout-${field.key}-error` : undefined}
                autoComplete={field.autoComplete}
                inputMode={field.key === "account_number" ? "numeric" : undefined}
                className={field.key === "account_number" ? "h-11 font-mono tracking-wider" : "h-11"}
              />
            </FormField>
          ))}
          {errors.form && (
            <p role="alert" className="text-sm text-danger">
              {errors.form}
            </p>
          )}
          <Button type="submit" hoverScale={1.02} disabled={pending} className="h-11 w-full rounded-full font-semibold">
            {pending ? "Saving…" : "Save bank account"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
