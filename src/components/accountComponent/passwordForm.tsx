"use client";

import { Eye, EyeOff } from "lucide-react";
import { type SubmitEvent, useState, useTransition } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { FormField } from "@/components/organizerComponent/onboarding/formField";
import { Input } from "@/components/ui/input";
import { type PasswordChange, PasswordChangeSchema } from "@/types/notification";
import { changePasswordAction } from "./actions";

const EMPTY: PasswordChange = { current_password: "", new_password: "", confirm_password: "" };

const FIELDS: { key: keyof PasswordChange; label: string; autoComplete: string }[] = [
  { key: "current_password", label: "Current password", autoComplete: "current-password" },
  { key: "new_password", label: "New password", autoComplete: "new-password" },
  { key: "confirm_password", label: "Repeat new password", autoComplete: "new-password" },
];

export function PasswordForm({ submitLabel = "Update password" }: { submitLabel?: string }) {
  const [values, setValues] = useState(EMPTY);
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const [pending, startSaving] = useTransition();
  const [formError, setFormError] = useState<string>();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = PasswordChangeSchema.safeParse(values);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.toReversed().map((issue) => [issue.path.join("."), issue.message])));
      return;
    }
    setErrors({});
    setFormError(undefined);
    startSaving(async () => {
      const answer = await changePasswordAction(result.data);
      if (!answer.ok) {
        setErrors(answer.errors ?? {});
        setFormError(answer.error);
        return;
      }
      setValues(EMPTY);
      setSaved(true);
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {FIELDS.map((item) => (
        <FormField key={item.key} id={item.key} label={item.label} error={errors[item.key]}>
          <Input
            id={item.key}
            type={visible ? "text" : "password"}
            value={values[item.key]}
            autoComplete={item.autoComplete}
            aria-invalid={errors[item.key] ? true : undefined}
            onChange={(event) => {
              setValues((current) => ({ ...current, [item.key]: event.target.value }));
              setSaved(false);
            }}
            className="h-11"
          />
        </FormField>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="sm" hoverScale={1} onClick={() => setVisible((value) => !value)} className="rounded-full">
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {visible ? "Hide passwords" : "Show passwords"}
        </Button>
        <div className="flex items-center gap-3">
          <p role="status" className={formError ? "text-sm text-danger" : "text-sm text-accent-lime"}>
            {formError ?? (saved && "Password updated. Other devices were signed out.")}
          </p>
          <Button type="submit" hoverScale={1.02} disabled={pending} className="h-11 rounded-full px-6 font-semibold">
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
