import { NotificationPreferencesForm } from "@/components/accountComponent/notificationPreferencesForm";
import { PasswordForm } from "@/components/accountComponent/passwordForm";
import { ProfileSummary } from "@/components/accountComponent/profileSummary";
import { requireGatekeeper } from "@/components/gateComponent/requireGatekeeper";
import { FormSection } from "@/components/organizerComponent/onboarding/formSection";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getGateSessions } from "@/lib/api/gate";
import { accountOf } from "@/lib/auth/currentUser";

export default async function Page() {
  const [me, sessions] = await Promise.all([requireGatekeeper(), getGateSessions()]);
  const { name, email } = accountOf(me);
  const events = [...new Set(sessions.map((session) => session.event_title))];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Gate" title="Profile" description="Your gate account. Your organizer manages your details and events." />
      <ProfileSummary name={name} email={email} roles={["Gatekeeper"]} memberSince={me.created_at} />

      {me.must_change_password && (
        <p role="alert" className="rounded-[20px] border border-warning/40 bg-warning/10 p-4 text-sm font-medium">
          You are still using the temporary password from your organizer. Set your own password below.
        </p>
      )}

      <FormSection id="account-heading" title="Account" description="Ask your organizer to change any of this.">
        <dl className="divide-y divide-text-primary/10 text-sm">
          <div className="flex justify-between gap-4 pb-3">
            <dt className="text-text-primary/70">Organizer</dt>
            <dd className="text-right font-medium">{me.gatekeeper_for?.company_name ?? "Not assigned"}</dd>
          </div>
          <div className="flex justify-between gap-4 pt-3">
            <dt className="text-text-primary/70">Events you scan</dt>
            <dd className="text-right font-medium">{events.join(", ") || "None yet"}</dd>
          </div>
        </dl>
      </FormSection>

      <FormSection
        id="password-heading"
        title="Password"
        description="Replace the temporary password your organizer gave you with one only you know."
      >
        <PasswordForm submitLabel="Set new password" />
      </FormSection>

      <FormSection id="channels-heading" title="Notifications" description="We tell you when you are assigned to an event and before the gate opens.">
        <NotificationPreferencesForm
          initial={{
            notify_push: me.preferences?.notify_push ?? true,
            notify_email: me.preferences?.notify_email ?? true,
            notify_sms: me.preferences?.notify_sms ?? false,
          }}
        />
      </FormSection>
    </div>
  );
}
