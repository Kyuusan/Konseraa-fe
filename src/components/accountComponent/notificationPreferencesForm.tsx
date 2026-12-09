"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/animate-ui/components/radix/switch";
import { Label } from "@/components/ui/label";
import type { NotificationPreferences } from "@/types/notification";
import { saveNotificationPreferencesAction } from "./actions";

// Konsera sends in-app notifications (always on) and email. Push and SMS are not
// part of the local demo, so only email can be switched; other saved values stay.
const CHANNELS: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  {
    key: "notify_email",
    label: "Show reminders by email",
    description:
      "Reminders 3 days and 1 day before your show. Order confirmations and payment reminders always arrive by email, and in-app notifications are always on.",
  },
];

// Each switch saves through PUT /users/me/preferences at once, and flips back if that fails.
export function NotificationPreferencesForm({ initial }: { initial: NotificationPreferences }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startSaving] = useTransition();

  function toggle(key: keyof NotificationPreferences, checked: boolean) {
    const previous = values;
    const next = { ...values, [key]: checked };
    setValues(next);
    setError(undefined);
    startSaving(async () => {
      const answer = await saveNotificationPreferencesAction(next);
      if (!answer.ok) {
        setValues(previous);
        setError(answer.error ?? "We couldn't save that. Try again.");
      }
    });
  }

  return (
    <>
    {error && (
      <p role="alert" className="mb-4 text-sm text-danger">
        {error}
      </p>
    )}
    <ul className="divide-y divide-text-primary/10">
      {CHANNELS.map((channel) => (
        <li key={channel.key} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
          <div className="space-y-0.5">
            <Label htmlFor={channel.key} className="text-sm font-semibold">
              {channel.label}
            </Label>
            <p className="text-sm text-text-primary/70">{channel.description}</p>
          </div>
          <Switch
            id={channel.key}
            checked={values[channel.key]}
            disabled={pending}
            onCheckedChange={(checked) => toggle(channel.key, checked)}
          />
        </li>
      ))}
    </ul>
    </>
  );
}
