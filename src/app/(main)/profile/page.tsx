import { FavoriteGenresForm } from "@/components/accountComponent/favoriteGenresForm";
import { NotificationPreferencesForm } from "@/components/accountComponent/notificationPreferencesForm";
import { PasswordForm } from "@/components/accountComponent/passwordForm";
import { PersonalInfoForm } from "@/components/accountComponent/personalInfoForm";
import { ProfileDetailsForm } from "@/components/accountComponent/profileDetailsForm";
import { ProfileSummary } from "@/components/accountComponent/profileSummary";
import { FormSection } from "@/components/organizerComponent/onboarding/formSection";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { StatusBadge } from "@/components/userComponent/shared/statusBadge";
import { getCategories } from "@/lib/api/catalog";
import { accountOf, requireMe } from "@/lib/auth/currentUser";
import { currentYear } from "@/lib/format";
import { GENDERS } from "@/types/user";

const asGender = (value: string | undefined) => GENDERS.find((gender) => gender === value) ?? "unspecified";

// One account for fans and organizers (agreed): the organizer part shows once they applied.
export default async function Page() {
  const [me, categories] = await Promise.all([requireMe("/profile"), getCategories()]);
  const { name, email } = accountOf(me);
  const roles = me.roles.includes("organizer") ? ["Fan", "Organizer"] : ["Fan"];
  const profile = me.profile;
  const preferences = me.preferences;
  const genres = categories.map((category) => category.name);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="Profile" description="Your details, music taste, password and how we reach you." />
      <ProfileSummary
        name={name}
        email={email}
        roles={roles}
        memberSince={me.created_at}
        aside={
          <ButtonLink href="/notifications" variant="outline" className="h-11 rounded-full px-5">
            Notifications
          </ButtonLink>
        }
      />

      <FormSection id="details-heading" title="Personal details" description="Shown on your tickets and used by organizers at the gate.">
        <ProfileDetailsForm initial={{ full_name: profile?.full_name ?? "", phone: me.phone ?? "" }} email={email} />
      </FormSection>

      <FormSection
        id="info-heading"
        title="Personal info"
        description="Optional. City, province and country start from the domicile you picked at sign-up."
      >
        <PersonalInfoForm
          currentYear={currentYear()}
          initial={{
            date_of_birth: profile?.date_of_birth?.slice(0, 10) ?? "",
            gender: asGender(profile?.gender),
            address_line: profile?.address_line ?? "",
            city: profile?.city ?? "",
            province: profile?.province ?? "",
            postal_code: profile?.postal_code ?? "",
            country: profile?.country || "ID",
          }}
        />
      </FormSection>

      <FormSection
        id="taste-heading"
        title="Music taste"
        description="Your favourite genres, first picked during sign-up. They decide what Home recommends."
      >
        <FavoriteGenresForm genres={genres} initial={preferences?.favorite_genres ?? []} />
      </FormSection>

      <FormSection id="password-heading" title="Password" description="Use at least 8 characters you don't use anywhere else.">
        <PasswordForm />
      </FormSection>

      <FormSection id="channels-heading" title="Notifications" description="Where we send booking updates and event reminders.">
        <NotificationPreferencesForm
          initial={{
            notify_push: preferences?.notify_push ?? true,
            notify_email: preferences?.notify_email ?? true,
            notify_sms: preferences?.notify_sms ?? false,
          }}
        />
      </FormSection>

      <FormSection
        id="organizer-heading"
        title="Organizer"
        description="Selling tickets uses this same account. Organizer details are managed from the organizer area."
      >
        {me.organizer ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-bg-surface-2 p-5">
            <div className="space-y-1">
              <p className="font-heading text-lg font-semibold">{me.organizer.company_name}</p>
              <StatusBadge status={me.organizer.verification_status} />
            </div>
            <ButtonLink href="/organizer" variant="outline" className="h-11 rounded-full px-5">
              Open organizer area
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-bg-surface-2 p-5">
            <p className="text-sm text-text-primary/80">You are not an organizer yet.</p>
            <ButtonLink href="/organizer" variant="outline" className="h-11 rounded-full px-5">
              Become an organizer
            </ButtonLink>
          </div>
        )}
      </FormSection>
    </div>
  );
}
