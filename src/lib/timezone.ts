/** UTC offset of a time zone at an instant, e.g. "+07:00". */
export function offsetOf(timeZone: string, at: Date) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((item) => item.type === "timeZoneName")?.value;
  const match = part?.match(/GMT([+-]\d{2}:\d{2})/);
  return match?.[1] ?? "+00:00";
}

/**
 * "YYYY-MM-DD" + "HH:mm" read as local time in `timeZone`, as an ISO string with
 * that zone's offset (e.g. "2026-12-12T20:00:00+07:00"). The offset is taken at
 * midday of that date, which is right for every zone without daylight saving and
 * for nearly every hour in the others.
 */
export function zonedIso(date: string, time: string, timeZone: string) {
  const clock = time.length === 5 ? `${time}:00` : time;
  return `${date}T${clock}${offsetOf(timeZone, new Date(`${date}T12:00:00Z`))}`;
}
