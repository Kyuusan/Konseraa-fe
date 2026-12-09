import { PayoutSummary } from "@/components/organizerComponent/payouts/payoutSummary";
import { PayoutTable } from "@/components/organizerComponent/payouts/payoutTable";
import { requireApprovedOrganizer } from "@/components/organizerComponent/requireApprovedOrganizer";
import { SectionHeader } from "@/components/userComponent/home/sectionHeader";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getOrganizerPayouts } from "@/lib/api/insights";

export default async function Page() {
  await requireApprovedOrganizer();
  const data = await getOrganizerPayouts();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Organizer"
        title="Payouts"
        description="Ticket sales, after promo discounts, are paid out 3 days after each event ends. Buyers pay the platform fee on top."
      />
      {data ? (
        <>
          <PayoutSummary summary={data.summary} account={data.account} />
          <section aria-labelledby="payouts-heading" className="space-y-4">
            <SectionHeader id="payouts-heading" title="Payouts per event" description="Newest first." />
            <PayoutTable payouts={data.payouts} />
          </section>
        </>
      ) : (
        <EmptyState title="Payouts aren't available right now" description="Refresh the page in a moment." />
      )}
    </div>
  );
}
