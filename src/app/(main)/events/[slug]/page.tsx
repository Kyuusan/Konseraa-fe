import { notFound } from "next/navigation";
import { QuestionsPanel } from "@/components/userComponent/community/questionsPanel";
import { ReportDialog } from "@/components/userComponent/community/reportDialog";
import { BookingPanel } from "@/components/userComponent/eventDetail/bookingPanel";
import { EventHero } from "@/components/userComponent/eventDetail/eventHero";
import { EventTabs } from "@/components/userComponent/eventDetail/eventTabs";
import { LineupList } from "@/components/userComponent/eventDetail/lineupList";
import { ReviewList } from "@/components/userComponent/eventDetail/reviewList";
import { VenueSeatMap } from "@/components/userComponent/shared/venueSeatMap";
import { getCatalogEvent, getEventLayout, getEventReviews } from "@/lib/api/catalog";
import { getEventQuestions } from "@/lib/api/community";
import { getReviewableBooking } from "@/lib/api/tickets";
import { accountOf, getMe } from "@/lib/auth/currentUser";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TABS = ["description", "lineup", "reviews", "qa"] as const;

export default async function Page({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { tab } = await searchParams;
  const [data, me] = await Promise.all([getCatalogEvent(slug), getMe()]);
  if (!data) notFound();

  const { event, detail, sessions, tiers } = data;
  const [layout, reviews, questions, reviewable] = await Promise.all([
    getEventLayout(event.slug),
    getEventReviews(event.slug),
    getEventQuestions(event.slug),
    me ? getReviewableBooking(event.id) : null,
  ]);
  const timeZone = event.venue.timezone;

  return (
    <div className="grid gap-8 pt-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
      <div className="space-y-10">
        <EventHero event={event} organizerName={detail.organizer_name} />
        <EventTabs
          initialTab={TABS.find((item) => item === tab) ?? "description"}
          description={event.description}
          lineup={<LineupList sessions={sessions} timeZone={timeZone} />}
          reviews={
            <ReviewList
              reviews={reviews}
              // The backend keeps no link between editions of a show yet.
              pastShow={null}
              eventEnded={reviewable?.eventEnded ?? event.status === "completed"}
              canReview={reviewable?.bookingId !== undefined}
              eventId={event.id}
              bookingId={reviewable?.bookingId}
              signedIn={me !== null}
              reviewerName={me ? accountOf(me).name : ""}
              timeZone={timeZone}
            />
          }
          questions={<QuestionsPanel slug={event.slug} questions={questions} signedIn={me !== null} timeZone={timeZone} />}
        />
      </div>
      <aside aria-label="Book tickets" className="lg:pt-0">
        <div className="space-y-4 lg:sticky lg:top-28">
          <BookingPanel event={event} sessions={sessions} />
          <VenueSeatMap layout={layout} tiers={tiers} eventTitle={event.title} />
          {me && <ReportDialog target="event" targetId={event.id} />}
        </div>
      </aside>
    </div>
  );
}
