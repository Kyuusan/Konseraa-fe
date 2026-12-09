"use client";

import { type SubmitEvent, useState, useTransition } from "react";
import { addCommissionAction } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { FormField } from "@/components/organizerComponent/onboarding/formField";
import { OptionSelect } from "@/components/organizerComponent/shared/optionSelect";
import { Input } from "@/components/ui/input";
import { type CommissionScope, CommissionFormSchema } from "@/types/system";

export interface ScopeOption {
  value: string;
  label: string;
}

const SCOPES: { value: CommissionScope; label: string }[] = [
  { value: "global", label: "Every event (default)" },
  { value: "organizer", label: "One organizer" },
  { value: "event", label: "One event" },
];

interface CommissionFormProps {
  organizers: ScopeOption[];
  events: ScopeOption[];
  onAdded: () => void;
}

export function CommissionForm({ organizers, events, onAdded }: CommissionFormProps) {
  const [scope, setScope] = useState<CommissionScope>("global");
  const [target, setTarget] = useState("");
  const [rate, setRate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startSaving] = useTransition();
  const targets = scope === "organizer" ? organizers : scope === "event" ? events : [];

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = CommissionFormSchema.safeParse({
      scope,
      scope_ref_id: scope === "global" || target === "" ? undefined : target,
      rate_percentage: rate.trim() === "" ? undefined : Number(rate.replace(",", ".")),
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.toReversed().map((issue) => [issue.path.join("."), issue.message])));
      return;
    }
    setErrors({});
    startSaving(async () => {
      const answer = await addCommissionAction(parsed.data);
      if (!answer.ok) {
        setErrors({ form: answer.error });
        return;
      }
      setRate("");
      onAdded();
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)_8rem_auto] sm:items-start">
      <FormField id="fee-scope" label="Applies to">
        <OptionSelect
          id="fee-scope"
          value={scope}
          options={SCOPES}
          onChange={(next) => {
            setScope(next);
            setTarget("");
          }}
        />
      </FormField>
      {scope === "global" ? (
        <div className="hidden sm:block" />
      ) : (
        <FormField id="fee-target" label={scope === "organizer" ? "Organizer" : "Event"} error={errors.scope_ref_id}>
          <OptionSelect
            id="fee-target"
            value={target}
            options={[{ value: "", label: targets.length ? "Choose…" : "Nothing to choose yet" }, ...targets]}
            onChange={setTarget}
            invalid={Boolean(errors.scope_ref_id)}
          />
        </FormField>
      )}
      <FormField id="fee-rate" label="Fee (%)" error={errors.rate_percentage}>
        <Input
          id="fee-rate"
          value={rate}
          onChange={(event) => setRate(event.target.value)}
          inputMode="decimal"
          placeholder="5"
          aria-invalid={errors.rate_percentage ? true : undefined}
          className="h-11"
        />
      </FormField>
      <div className="space-y-2 sm:pt-7">
        <Button type="submit" hoverScale={1.02} disabled={pending} className="h-11 w-full rounded-full px-5 font-semibold sm:w-auto">
          {pending ? "Saving…" : "Set fee"}
        </Button>
      </div>
      {errors.form && (
        <p role="alert" className="text-sm text-danger sm:col-span-4">
          {errors.form}
        </p>
      )}
    </form>
  );
}
