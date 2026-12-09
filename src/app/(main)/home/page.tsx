import { EventCard } from "@/components/userComponent/eventCatalog/eventCard";
import { FeaturedRow } from "@/components/userComponent/eventCatalog/featuredRow";
import { CityTiles, cityTilesFrom } from "@/components/userComponent/home/cityTiles";
import { GenreShortcuts } from "@/components/userComponent/home/genreShortcuts";
import { HeroBanners } from "@/components/userComponent/home/heroBanners";
import { SectionHeader } from "@/components/userComponent/home/sectionHeader";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { getCatalogEvents } from "@/lib/api/catalog";
import { getMe } from "@/lib/auth/currentUser";

const SOON_COUNT = 4;
const RECOMMENDED_COUNT = 8;

export default async function Page() {
  const [upcoming, featured, me] = await Promise.all([getCatalogEvents(), getCatalogEvents(true), getMe()]);

  if (upcoming.length === 0) {
    return (
      <div className="pt-4">
        <EmptyState title="No shows on sale yet" description="New concerts appear here as soon as organizers publish them." />
      </div>
    );
  }

  const soonest = upcoming.slice(0, SOON_COUNT);
  const favoriteGenres = me?.preferences?.favorite_genres ?? [];
  const recommended = (
    favoriteGenres.length > 0
      ? upcoming.filter((event) => event.categories.some((genre) => favoriteGenres.includes(genre)))
      : upcoming
  ).slice(0, RECOMMENDED_COUNT);
  const genres = [...new Set(upcoming.flatMap((event) => event.categories))].toSorted();
  // The banners show the featured events first, then the next shows.
  const [heroMain, heroSecondary] = [...featured, ...upcoming.filter((event) => !featured.some((item) => item.id === event.id))];

  return (
    <div className="space-y-14 pt-4">
      {heroMain && heroSecondary && <HeroBanners main={heroMain} secondary={heroSecondary} />}

      <GenreShortcuts genres={genres} />

      {featured.length > 0 && (
        <section aria-labelledby="featured-heading" className="space-y-5">
          <SectionHeader id="featured-heading" title="Featured events" href="/events" />
          <FeaturedRow events={featured} />
        </section>
      )}

      <section aria-labelledby="soon-heading" className="space-y-5">
        <SectionHeader id="soon-heading" title="Happening soon" description="The next shows on the calendar." href="/events" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {soonest.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </section>

      <section aria-labelledby="cities-heading" className="space-y-5">
        <SectionHeader id="cities-heading" title="Browse by city" />
        <CityTiles tiles={cityTilesFrom(upcoming)} />
      </section>

      {recommended.length > 0 && (
        <section aria-labelledby="recommended-heading" className="space-y-5">
          <SectionHeader
            id="recommended-heading"
            title="Recommended for you"
            description={
              favoriteGenres.length > 0
                ? `Based on your favourite genres: ${favoriteGenres.join(", ")}.`
                : "Pick your favourite genres in your profile to tune these."
            }
            href="/events"
            linkLabel="Browse all events"
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {recommended.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
