import type { ResourceConversion } from './event';

/**
 * Computes the resource amount a shortcut chip should set.
 *
 * - `'max'` spends everything owned, capped at the conversion cap.
 * - A percentage floors `owned * pct / 100`, then clamps down to the cap.
 *
 * Results are never clamped up to the conversion minimum; the caller surfaces
 * a "need at least" hint for below-minimum amounts.
 */
export function shortcutValue(
  owned: number,
  pct: number | 'max',
  conversion: ResourceConversion
): number {
  if (pct === 'max') {
    return Math.min(owned, conversion.maximumResourceAmount ?? owned);
  }

  const raw = Math.floor((owned * pct) / 100);
  return Math.min(raw, conversion.maximumResourceAmount ?? Infinity);
}
