import { redirect } from "next/navigation";
import { ApplicationForm } from "@/components/organizerComponent/onboarding/applicationForm";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getOrganizerApplication } from "@/lib/api/organizer";
import { accountOf, requireMe } from "@/lib/auth/currentUser";

export default async function Page() {
  const me = await requireMe("/organizer/apply");
  const application = me.organizer ? await getOrganizerApplication(me.organizer.id) : null;
  const status = application?.organizer.verification_status;
  const hasIdCard = application?.documents.some((document) => document.document_type === "ktp") ?? false;
  // First-time applicants, rejected applications, and pending ones whose KTP never arrived can (re)submit.
  if (status && status !== "rejected" && !(status === "pending" && !hasIdCard)) redirect("/organizer");
  const { name, email } = accountOf(me);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={status === "rejected" ? "Resubmit application" : "Become an organizer"}
        title="Organizer verification"
        description="We check who is behind every event before tickets go on sale. This takes one form."
        actions={
          <ButtonLink href="/organizer" variant="outline" className="rounded-full">
            Back
          </ButtonLink>
        }
      />
      <ApplicationForm
        initial={
          application
            ? {
                company_name: application.organizer.company_name,
                legal_entity_type: application.organizer.legal_entity_type,
              }
            : undefined
        }
        owner={{ full_name: name, email, phone: me.phone }}
      />
    </div>
  );
}
