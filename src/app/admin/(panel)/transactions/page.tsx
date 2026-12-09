import { FinanceSummary } from "@/components/adminComponent/finance/financeSummary";
import { FinanceView } from "@/components/adminComponent/finance/financeView";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getAdminPayouts, getAdminTransactions, getFinanceSummary, getPayoutCandidates } from "@/lib/api/admin";

export default async function Page() {
  const [summary, transactions, payouts, candidates] = await Promise.all([
    getFinanceSummary(),
    getAdminTransactions(),
    getAdminPayouts(),
    getPayoutCandidates(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Transactions"
        description="Bookings across every organizer, the platform fee buyers pay on top, and the payouts that go to organizers."
      />
      {summary ? (
        <FinanceSummary summary={summary} />
      ) : (
        <EmptyState title="Totals aren't available right now" description="Refresh the page in a moment." />
      )}
      <FinanceView transactions={transactions} payouts={payouts} candidates={candidates} />
    </div>
  );
}
