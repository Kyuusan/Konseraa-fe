import { NotificationPreferencesForm } from "@/components/accountComponent/notificationPreferencesForm";
import { PasswordForm } from "@/components/accountComponent/passwordForm";
import { ProfileDetailsForm } from "@/components/accountComponent/profileDetailsForm";
import { ProfileSummary } from "@/components/accountComponent/profileSummary";
import { FormSection } from "@/components/organizerComponent/onboarding/formSection";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { accountOf, requireMe } from "@/lib/auth/currentUser";

export default async function Page() {
  const me = await requireMe("/admin/profile");
  const { name, email } = accountOf(me);
  const role = me.roles.includes("super_admin") ? "Super admin" : "Event admin";

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Profile" description="Your admin account. Every action you take is logged." />
      <ProfileSummary
        name={name}
        email={email}
        roles={[role]}
        memberSince={me.created_at}
        aside={
          <ButtonLink href="/admin/notifications" variant="outline" className="h-11 rounded-full px-5">
            Notifications
          </ButtonLink>
        }
      />

      <FormSection id="details-heading" title="Personal details" description="Shown to other admins in the audit log.">
        <ProfileDetailsForm initial={{ full_name: me.profile?.full_name ?? "", phone: me.phone ?? "" }} email={email} />
      </FormSection>

      <FormSection id="password-heading" title="Password" description="Admin accounts can approve events and payouts. Use a long, unique password.">
        <PasswordForm />
      </FormSection>

      <FormSection id="channels-heading" title="Notifications" description="Where we tell you about new reviews, applications and payouts.">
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
