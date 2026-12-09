"use client";

import { type SubmitEvent, useState, useTransition } from "react";
import { setMaintenanceAction } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Switch } from "@/components/animate-ui/components/radix/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAINTENANCE_MESSAGE_MAX, type Maintenance, MaintenanceFormSchema } from "@/types/system";

// While on, everyone except admins sees the maintenance page and the API answers 503.
// Admin pages and sign-in keep working so the switch can be turned off again.
export function MaintenanceForm({ initial }: { initial: Maintenance | null }) {
  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const [message, setMessage] = useState(initial?.message ?? "");
  const [saved, setSaved] = useState(initial?.enabled ?? false);
  const [error, setError] = useState<string | null>(initial ? null : "We couldn't load the current setting. Refresh the page.");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startSaving] = useTransition();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = MaintenanceFormSchema.safeParse({ enabled, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the message.");
      return;
    }
    setError(null);
    setNotice(null);
    startSaving(async () => {
      const answer = await setMaintenanceAction(parsed.data);
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      setSaved(parsed.data.enabled);
      setNotice(
        parsed.data.enabled ? "Maintenance mode is on. Visitors see the maintenance page within 30 seconds." : "Konsera is open again.",
      );
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-[20px] bg-bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-xl font-semibold">Maintenance mode</h2>
          <p className="text-sm text-text-primary/70">
            {saved ? "On: fans, organizers and gatekeepers can't use Konsera right now." : "Off: Konsera is open to everyone."}
          </p>
        </div>
        <Switch id="maintenance-enabled" checked={enabled} onCheckedChange={setEnabled} aria-label="Maintenance mode" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="maintenance-message" className="text-sm font-medium">
          Message for visitors (optional)
        </Label>
        <Textarea
          id="maintenance-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={MAINTENANCE_MESSAGE_MAX}
          rows={3}
          placeholder="We're upgrading Konsera. Back by 22:00 WIB."
          className="resize-none bg-bg-base"
        />
        <p className="text-xs text-text-muted">Shown on the maintenance page. Up to {MAINTENANCE_MESSAGE_MAX} characters.</p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-accent-lime">
          {notice}
        </p>
      )}
      <Button type="submit" hoverScale={1.02} disabled={pending} className="h-11 rounded-full px-6 font-semibold">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
