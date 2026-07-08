import { describe, expect, it } from 'vitest';
import { holidayConvoyEvent } from './event';
import { shortcutValue } from './conversion-shortcuts';

const { coal, steel } = holidayConvoyEvent.resourceConversions;

describe('shortcutValue', () => {
  it('computes percentages as full conversion blocks', () => {
    expect(shortcutValue(1000, 25, steel)).toBe(0);
    expect(shortcutValue(1000, 50, steel)).toBe(500);
    expect(shortcutValue(1000, 75, steel)).toBe(500);
  });

  it('floors fractional percentage results before snapping to a block', () => {
    expect(shortcutValue(333, 25, steel)).toBe(0);
    expect(shortcutValue(777, 75, steel)).toBe(500);
  });

  it('clamps percentage results down to the cap', () => {
    // coal caps at 650,000
    expect(shortcutValue(1_000_000, 75, coal)).toBe(650_000);
    expect(shortcutValue(1_000_000, 50, coal)).toBe(500_000);
  });

  it('clamps max to the cap when owned exceeds it', () => {
    expect(shortcutValue(1_000_000, 'max', coal)).toBe(650_000);
  });

  it('spends the largest valid block for max below the cap', () => {
    expect(shortcutValue(300_000, 'max', coal)).toBe(300_000);
    expect(shortcutValue(12_345, 'max', coal)).toBe(10_000);
  });

  it('does not clamp when the resource has no cap', () => {
    expect(shortcutValue(1_000_000, 75, steel)).toBe(750_000);
    expect(shortcutValue(1_000_000, 'max', steel)).toBe(1_000_000);
  });

  it('returns zero when the owned amount is below the conversion minimum', () => {
    expect(shortcutValue(4_999, 'max', coal)).toBe(0);
    expect(shortcutValue(499, 'max', steel)).toBe(0);
  });
});
