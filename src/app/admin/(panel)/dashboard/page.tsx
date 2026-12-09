import { PayoutsDueList, TransactionsTable } from "@/components/adminComponent/dashboard/moneyTables";
import { OverviewKpis } from "@/components/adminComponent/dashboard/overviewKpis";
import { ReviewQueueCard } from "@/components/adminComponent/dashboard/reviewQueueCard";
import { EventReviewTable, VerificationTable } from "@/components/adminComponent/dashboard/reviewTables";
import { SalesChart } from "@/components/organizerComponent/dashboard/salesChart";
import { SectionHeader } from "@/components/userComponent/home/sectionHeader";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import {
  getAdminOverview,
  getAdminTransactions,
  getPayoutsDue,
  getPendingEventReviews,
  getPendingVerifications,
} from "@/lib/api/admin";

const oldest = (items: { submitted_at: string }[]) => items.map((item) => item.submitted_at).toSorted()[0];

/** Latest bookings shown on the dashboard. */
const RECENT_COUNT = 6;

export default async function Page() {
  const [overview, eventReviews, verifications, payoutsDue, transactions] = await Promise.all([
    getAdminOverview(),
    getPendingEventReviews(),
    getPendingVerifications(),
    getPayoutsDue(),
    getAdminTransactions(RECENT_COUNT),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Platform overview" description="Sales across Konsera and what is waiting for a decision." />

      {overview ? (
        <OverviewKpis overview={overview} />
      ) : (
        <EmptyState title="Platform numbers aren't available right now" description="Refresh the page in a moment." />
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <SalesChart data={overview?.gross_by_month ?? []} />
        <div className="space-y-6">
          <ReviewQueueCard
            queues={[
              {
                label: "Event reviews",
                count: eventReviews.length,
                oldest: oldest(eventReviews),
                href: "/admin/events",
              },
              {
                label: "Organizer verifications",
                count: verifications.length,
                oldest: oldest(verifications),
                href: "/admin/verifications",
              },
            ]}
          />
        </div>
      </div>

      <section aria-labelledby="event-reviews-heading" className="space-y-4 pt-4">
        <SectionHeader
          id="event-reviews-heading"
          title="Event reviews"
          description="Check the details and the permit. Approved events go live right away."
          href="/admin/events"
        />
        <EventReviewTable reviews={eventReviews} />
      </section>

      <div className="grid gap-6 pt-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="verifications-heading" className="min-w-0 space-y-4">
          <SectionHeader
            id="verifications-heading"
            title="Organizer verifications"
            description="Match the person in charge with their ID card before approving."
            href="/admin/verifications"
          />
          <VerificationTable verifications={verifications} />
        </section>
        <div className="xl:pt-15">
          <PayoutsDueList payouts={payoutsDue} />
        </div>
      </div>

      <section aria-labelledby="transactions-heading" className="space-y-4 pt-4">
        <SectionHeader
          id="transactions-heading"
          title="Recent transactions"
          description="Latest bookings across all organizers."
          href="/admin/transactions"
        />
        <TransactionsTable transactions={transactions} />
      </section>
    </div>
  );
}
