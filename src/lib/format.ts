/** Rupiah with Indonesian grouping and no decimals, e.g. "Rp 150.000" (agreed currency: IDR). */
const priceFormatter = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

/** The only way prices are shown. Amounts come from the backend as-is. */
export function formatPrice(amount: number) {
  return priceFormatter.format(amount);
}

/** Formats an ISO date in the venue's time zone so server and browser render the same text. */
export function formatDateTime(
  iso: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" },
) {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(new Date(iso));
}

export function formatDate(iso: string, timeZone: string) {
  return formatDateTime(iso, timeZone, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function formatTime(iso: string, timeZone: string) {
  return formatDateTime(iso, timeZone, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
}

const numberFormatter = new Intl.NumberFormat("en-US");

export function formatNumber(value: number) {
  return numberFormatter.format(value);
}

const compactNumberFormatter = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Short Rupiah for chart labels, e.g. "Rp161.8M" (English abbreviations, like the rest of the UI). */
export function formatPriceCompact(amount: number) {
  return `Rp${compactNumberFormatter.format(amount)}`;
}

/** The current calendar year, for ranges like a date-of-birth picker. */
export const currentYear = () => new Date().getFullYear();
