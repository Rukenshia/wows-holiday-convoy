import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  isoDateBefore,
  isoDateToUtcMs,
  utcDayStart,
  utcMsToIsoDate
} from './dates';

describe('iso date helpers', () => {
  it('reads ISO dates as UTC midnight regardless of the host offset', () => {
    expect(isoDateToUtcMs('2026-08-12')).toBe(Date.UTC(2026, 7, 12));
    expect(utcMsToIsoDate(isoDateToUtcMs('2026-08-12'))).toBe('2026-08-12');
  });

  it('steps back one calendar day across month and year boundaries', () => {
    expect(isoDateBefore('2026-09-01')).toBe('2026-08-31');
    expect(isoDateBefore('2027-01-01')).toBe('2026-12-31');
  });

  it('takes the UTC day start of an instant', () => {
    expect(utcDayStart(new Date('2026-08-12T23:59:59.999Z'))).toBe(
      Date.UTC(2026, 7, 12)
    );
    expect(utcDayStart(new Date('2026-08-13T00:00:00Z'))).toBe(
      Date.UTC(2026, 7, 13)
    );
  });

  it('uses a 24 hour day constant', () => {
    expect(DAY_MS).toBe(24 * 60 * 60 * 1000);
  });
});
