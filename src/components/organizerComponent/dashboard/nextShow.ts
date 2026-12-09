import type { OrganizerEvent } from "@/types/organizer";

/** The organizer's next published event that has not started yet (clock read here, not in render). */
export function nextPublishedShow(events: OrganizerEvent[]) {
  const now = Date.now();
  return events
    .filter((event) => event.status === "published" && event.starts_at !== null && Date.parse(event.starts_at) >= now)
    .toSorted((a, b) => Date.parse(a.starts_at ?? "") - Date.parse(b.starts_at ?? ""))[0];
}
