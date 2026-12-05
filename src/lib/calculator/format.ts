import { isoDateToUtcMs } from '$lib/dates';

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

const shortDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC'
});

export function formatShortDate(iso: string): string {
  return shortDateFormat.format(isoDateToUtcMs(iso));
}
