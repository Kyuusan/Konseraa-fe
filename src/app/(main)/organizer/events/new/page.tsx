import { EventWizard } from "@/components/organizerComponent/eventWizard/eventWizard";
import { emptyValues, valuesFromDraft } from "@/components/organizerComponent/eventWizard/wizardValues";
import { requireApprovedOrganizer } from "@/components/organizerComponent/requireApprovedOrganizer";
import { param } from "@/components/userComponent/checkout/checkoutParams";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getCategories } from "@/lib/api/catalog";
import { getOrganizerEventDetail } from "@/lib/api/events";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: PageProps) {
  await requireApprovedOrganizer();
  const draftSlug = param(await searchParams, "draft");
  // Drafts and rejected events reopen in the wizard; anything else starts a new event.
  const [detail, categories] = await Promise.all([
    draftSlug ? getOrganizerEventDetail(draftSlug) : null,
    getCategories(),
  ]);
  const draft = detail && ["draft", "rejected"].includes(detail.event.status) ? detail : null;
  const resubmit = draft?.event.status === "rejected";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={resubmit ? "Fix and resubmit" : draft ? "Continue draft" : "New event"}
        title={draft ? draft.event.title : "Create event"}
        description="Fill in five short steps. Your event is reviewed before it goes on sale."
        actions={
          <ButtonLink
            href={resubmit && draft ? `/organizer/events/${draft.event.slug}` : "/organizer/events"}
            variant="outline"
            className="rounded-full"
          >
            Cancel
          </ButtonLink>
        }
      />
      {resubmit && draft?.event.rejection_reason && (
        <div role="alert" className="rounded-[20px] border border-danger/40 bg-danger/10 p-5">
          <p className="text-xs font-semibold tracking-widest text-danger uppercase">Reason from the reviewer</p>
          <p className="mt-2">{draft.event.rejection_reason}</p>
        </div>
      )}
      <EventWizard
        key={draft?.event.slug ?? "new"}
        eventId={draft?.event.id}
        initial={
          draft ? valuesFromDraft(draft.event, draft.sessions, draft.tiers, draft.layout, draft.address) : emptyValues()
        }
        categories={categories.map((category) => category.name)}
      />
    </div>
  );
}
