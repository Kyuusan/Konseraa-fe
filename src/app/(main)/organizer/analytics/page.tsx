import { ArrivalsHeatmap } from "@/components/organizerComponent/analytics/arrivalsHeatmap";
import { AttendanceForecast } from "@/components/organizerComponent/analytics/attendanceForecast";
import { DailySalesChart } from "@/components/organizerComponent/analytics/dailySalesChart";
import { EventPicker } from "@/components/organizerComponent/analytics/eventPicker";
import { TierBreakdownTable } from "@/components/organizerComponent/analytics/tierBreakdownTable";
import { EventStats } from "@/components/organizerComponent/eventDetail/eventStats";
import { requireApprovedOrganizer } from "@/components/organizerComponent/requireApprovedOrganizer";
import { param } from "@/components/userComponent/checkout/checkoutParams";
import { SectionHeader } from "@/components/userComponent/home/sectionHeader";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getOrganizerEvents } from "@/lib/api/events";
import { getEventAnalytics } from "@/lib/api/insights";

/** Daily sales cover the last 30 days. */
const DAYS = 30;

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Only events that have been on sale have numbers to show. */
const WITH_SALES = ["published", "ongoing", "completed"];

export default async function Page({ searchParams }: PageProps) {
  await requireApprovedOrganizer();
  const events = (await getOrganizerEvents()).filter((event) => WITH_SALES.includes(event.status));
  const requested = param(await searchParams, "event");
  const event = events.find((item) => item.slug === requested) ?? events[0];

  const header = (
    <PageHeader eyebrow="Organizer" title="Analytics" description="How each event is selling and when people arrive." />
  );

  if (!event) {
    return (
      <div className="space-y-8">
        {header}
        <EmptyState title="Nothing to analyse yet" description="Numbers show up here once one of your events goes on sale." />
      </div>
    );
  }

  const analytics = await getEventAnalytics(event.id, DAYS);
  const picker = <EventPicker events={events.map(({ slug, title }) => ({ slug, title }))} value={event.slug} />;

  if (!analytics) {
    return (
      <div className="space-y-6">
        {header}
        {picker}
        <EmptyState title="Analytics aren't available right now" description="Refresh the page in a moment." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {picker}
      <EventStats event={event} />
      <DailySalesChart daily={analytics.daily} windowTickets={analytics.window_tickets} windowGross={analytics.window_gross} />

      <section aria-labelledby="tiers-heading" className="space-y-4 pt-2">
        <SectionHeader id="tiers-heading" title="Sales by tier" description="Sold against each tier's quota per session." />
        <TierBreakdownTable tiers={analytics.tiers} />
      </section>

      <section aria-labelledby="forecast-heading" className="space-y-4 pt-2">
        <SectionHeader id="forecast-heading" title="Attendance forecast" description="How many ticket holders will likely come, from your past shows." />
        <AttendanceForecast forecast={analytics.forecast} />
      </section>

      <section aria-labelledby="arrivals-heading" className="space-y-4 pt-2">
        <SectionHeader id="arrivals-heading" title="Arrivals by time" description="When ticket holders came through the gates." />
        {analytics.arrivals ? (
          <ArrivalsHeatmap arrivals={analytics.arrivals} />
        ) : (
          <p className="rounded-[20px] bg-bg-surface p-5 text-sm text-text-primary/70">
            Shows once the gates of a session have opened.
          </p>
        )}
      </section>
    </div>
  );
}
