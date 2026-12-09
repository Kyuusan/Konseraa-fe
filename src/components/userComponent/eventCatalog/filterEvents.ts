import type { ConcertEvent, EventSort } from "@/types/event";

// Filters run in the browser over the catalogue (GET /catalog/events, all pages):
// search, city, genre, dates, price, organizer rating and sort.

/** "popularity" is left out until real sales data exists. */
export const CATALOG_SORTS = ["newest", "price_asc", "price_desc"] as const satisfies readonly EventSort[];
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export const SORT_LABELS: Record<CatalogSort, string> = {
  newest: "Newest",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
};

export type CatalogFilters = {
  query: string;
  city: string;
  genres: string[];
  dateFrom: string;
  dateTo: string;
  priceMin: string;
  priceMax: string;
  /** Organizer rating floor: "" (any), "3", "4" or "4.5". */
  minRating: string;
  sort: CatalogSort;
};

export const RATING_FLOORS = [
  { value: "", label: "Any rating" },
  { value: "3", label: "3 stars and up" },
  { value: "4", label: "4 stars and up" },
  { value: "4.5", label: "4.5 stars and up" },
] as const;

export const ALL_CITIES = "all";

export const DEFAULT_FILTERS: CatalogFilters = {
  query: "",
  city: ALL_CITIES,
  genres: [],
  dateFrom: "",
  dateTo: "",
  priceMin: "",
  priceMax: "",
  minRating: "",
  sort: "newest",
};

const matchesQuery = (event: ConcertEvent, query: string) => {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return [event.title, event.venue.name, event.venue.city, ...event.categories].some((text) =>
    text.toLowerCase().includes(needle),
  );
};

const toNumber = (value: string) => (value.trim() === "" ? null : Number(value));
/** The first show's date ("YYYY-MM-DD") in the venue's own time zone. */
const localDate = (event: ConcertEvent) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: event.venue.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(event.starts_at),
  );

export function countActiveFilters(filters: CatalogFilters) {
  return [
    filters.city !== ALL_CITIES,
    filters.genres.length > 0,
    filters.dateFrom !== "" || filters.dateTo !== "",
    filters.priceMin !== "" || filters.priceMax !== "",
    filters.minRating !== "",
  ].filter(Boolean).length;
}

export function filterEvents(events: ConcertEvent[], filters: CatalogFilters) {
  const min = toNumber(filters.priceMin);
  const max = toNumber(filters.priceMax);
  const rating = toNumber(filters.minRating);

  const matches = events.filter(
    (event) =>
      matchesQuery(event, filters.query) &&
      (filters.city === ALL_CITIES || event.venue.city === filters.city) &&
      (filters.genres.length === 0 || event.categories.some((genre) => filters.genres.includes(genre))) &&
      (filters.dateFrom === "" || localDate(event) >= filters.dateFrom) &&
      (filters.dateTo === "" || localDate(event) <= filters.dateTo) &&
      (min === null || event.min_price >= min) &&
      (max === null || event.min_price <= max) &&
      // Organizers without reviews yet drop out once a floor is set.
      (rating === null || (event.organizer_rating !== null && event.organizer_rating >= rating)),
  );

  switch (filters.sort) {
    case "price_asc":
      return matches.toSorted((a, b) => a.min_price - b.min_price);
    case "price_desc":
      return matches.toSorted((a, b) => b.min_price - a.min_price);
    case "newest":
      return matches;
  }
}
