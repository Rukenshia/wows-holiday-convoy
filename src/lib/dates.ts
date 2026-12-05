/** Milliseconds in one calendar day. */
export const DAY_MS = 86_400_000;

/** Midnight UTC of the calendar day `date` falls on. */
export function utcDayStart(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Midnight UTC of an ISO `YYYY-MM-DD` date. */
export function isoDateToUtcMs(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/** The ISO `YYYY-MM-DD` date of a UTC timestamp. */
export function utcMsToIsoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The ISO date one calendar day before `iso`. */
export function isoDateBefore(iso: string): string {
  return utcMsToIsoDate(isoDateToUtcMs(iso) - DAY_MS);
}
