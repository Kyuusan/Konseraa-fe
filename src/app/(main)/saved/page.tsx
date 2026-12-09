import { SavedEvents } from "@/components/userComponent/saved/savedEvents";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getCatalogEvents } from "@/lib/api/catalog";
import { getFavoriteIds } from "@/lib/api/favorites";

export default async function Page() {
  const [ids, events] = await Promise.all([getFavoriteIds(), getCatalogEvents()]);
  // Only upcoming public events are listed; un-saving here just hides them.
  const saved = events.filter((event) => ids.includes(event.id));

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Explore" title="Saved events" description="Shows you want to keep an eye on." />
      <SavedEvents events={saved} initialIds={ids} />
    </div>
  );
}
