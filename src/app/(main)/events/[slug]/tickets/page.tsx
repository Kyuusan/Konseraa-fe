import { notFound } from "next/navigation";
import { param } from "@/components/userComponent/checkout/checkoutParams";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { VenueSeatMap } from "@/components/userComponent/shared/venueSeatMap";
import { TierSelector } from "@/components/userComponent/ticketSelection/tierSelector";
import { getCatalogEvent, getEventLayout, saleStateOf, tiersForSession } from "@/lib/api/catalog";
import { formatDate, formatTime } from "@/lib/format";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Events whose later sessions may still be on sale. */
const ON_SALE = ["published", "ongoing"];

export default async function Page({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const data = await getCatalogEvent(slug);
  if (!data) notFound();

  const { event, detail, sessions } = data;
  const requested = param(await searchParams, "session");
  const session = sessions.find((item) => item.id === requested) ?? sessions[0];
  const timeZone = event.venue.timezone;
  const tiers = session ? tiersForSession(detail, session.id) : [];
  const saleStates = Object.fromEntries(tiers.map((tier) => [tier.id, saleStateOf(tier)]));
  const layout = await getEventLayout(event.slug);

  const backLink = (
    <ButtonLink href={`/events/${event.slug}`} variant="outline" hoverScale={1} className="rounded-full">Back to event</ButtonLink>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Choose tickets"
        title={event.title}
        description={
          session
            ? `${session.session_name} · ${formatDate(session.start_at, timeZone)} · ${formatTime(session.start_at, timeZone)} · ${event.venue.name}`
            : event.venue.name
        }
        actions={backLink}
      />
      {ON_SALE.includes(event.status) && session && tiers.length > 0 ? (
        <TierSelector
          eventId={event.id}
          sessionId={session.id}
          tiers={tiers}
          saleStates={saleStates}
          timeZone={timeZone}
          seatMap={
            layout.sections.length > 0 ? (
              <VenueSeatMap
                variant="inline"
                layout={layout}
                tiers={tiers}
                eventTitle={event.title}
                description="Match each tier to its area. Not to scale."
              />
            ) : undefined
          }
        />
      ) : (
        <EmptyState
          title="Ticket sales are closed"
          description="This session isn't selling tickets right now."
          action={backLink}
        />
      )}
    </div>
  );
}
