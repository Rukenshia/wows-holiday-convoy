import { describe, expect, it } from 'vitest';
import { formatNumber, formatShortDate } from './format';

describe('number formatting', () => {
  it('groups thousands and rounds', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(1234567.6)).toBe('1,234,568');
  });
});

describe('short date formatting', () => {
  it('formats ISO dates in UTC', () => {
    expect(formatShortDate('2026-08-12')).toBe('Aug 12');
    expect(formatShortDate('2027-01-31')).toBe('Jan 31');
  });
});
