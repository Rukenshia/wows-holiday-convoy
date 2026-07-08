import type { ResourceConversion } from './event';
import { snapResourceConversionAmount } from './tokens';

/**
 * Computes the resource amount a shortcut chip should set.
 *
 * - `'max'` spends the largest valid conversion block from the owned amount.
 * - A percentage floors `owned * pct / 100`, then snaps down to a valid block.
 */
export function shortcutValue(
  owned: number,
  pct: number | 'max',
  conversion: ResourceConversion
): number {
  const raw = pct === 'max' ? owned : Math.floor((owned * pct) / 100);
  return snapResourceConversionAmount(raw, conversion);
}
