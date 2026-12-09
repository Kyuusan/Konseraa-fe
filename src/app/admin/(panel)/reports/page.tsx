import { ReportQueue } from "@/components/adminComponent/reports/reportQueue";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getContentReports } from "@/lib/api/system";

export default async function Page() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin"
        title="Reports"
        description="Reports from fans about reviews, Q&A posts and events, and from buyers about their orders. Hide what breaks the rules, or dismiss the report."
      />
      <ReportQueue reports={await getContentReports()} />
    </div>
  );
}
