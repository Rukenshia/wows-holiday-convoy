export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

const shortDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC'
});

export function formatShortDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return shortDateFormat.format(Date.UTC(year, month - 1, day));
}
