// Calendar days without a time, written like 2027-01-05. As text they sort and
// compare correctly, and they're the same day in every timezone.

/** What's wrong with a day, or null if it's fine. */
export function dayProblem(day: string): string | null {
  // Someone typing a year passes through years such as 0202.
  const isDay = /^2\d{3}-\d{2}-\d{2}$/.test(day);
  const date = new Date(`${day}T00:00:00Z`);
  return isDay &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(day)
    ? null
    : "Enter a date from the year 2000 on.";
}

/** The day it is at a moment, in a timezone. By default, the device's own. */
export function dayAt(moment: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  const part = (type: string) =>
    parts.find((part) => part.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The day that's so many days after another. */
export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/** A day to read, such as "Jan 5". The year is left out if it's this year. */
export function formatDay(day: string, today: string | null): string {
  const isThisYear = !today || day.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: isThisYear ? undefined : "numeric",
  }).format(new Date(`${day}T00:00:00Z`));
}
