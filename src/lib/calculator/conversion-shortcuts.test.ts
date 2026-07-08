import { describe, expect, it } from 'vitest';
import { holidayConvoyEvent } from './event';
import { shortcutValue } from './conversion-shortcuts';

const { coal, steel } = holidayConvoyEvent.resourceConversions;

describe('shortcutValue', () => {
  it('computes basic percentages of the owned amount', () => {
    expect(shortcutValue(1000, 25, steel)).toBe(250);
    expect(shortcutValue(1000, 50, steel)).toBe(500);
    expect(shortcutValue(1000, 75, steel)).toBe(750);
  });

  it('floors fractional percentage results', () => {
    // 333 * 25 / 100 = 83.25 -> 83
    expect(shortcutValue(333, 25, steel)).toBe(83);
    // 777 * 75 / 100 = 582.75 -> 582
    expect(shortcutValue(777, 75, steel)).toBe(582);
  });

  it('clamps percentage results down to the cap', () => {
    // coal caps at 650,000
    expect(shortcutValue(1_000_000, 75, coal)).toBe(650_000);
    expect(shortcutValue(1_000_000, 50, coal)).toBe(500_000);
  });

  it('clamps max to the cap when owned exceeds it', () => {
    expect(shortcutValue(1_000_000, 'max', coal)).toBe(650_000);
  });

  it('spends everything for max below the cap', () => {
    expect(shortcutValue(300_000, 'max', coal)).toBe(300_000);
  });

  it('does not clamp when the resource has no cap', () => {
    expect(shortcutValue(1_000_000, 75, steel)).toBe(750_000);
    expect(shortcutValue(1_000_000, 'max', steel)).toBe(1_000_000);
  });
});
