import type { ResourceConversion } from './event';
import { snapResourceConversionAmount } from './tokens';

export type ResourceShortcut = number | 'max';

/**
 * Computes the resource amount a shortcut chip should set.
 *
 * - `'max'` spends the largest valid conversion block from the owned amount.
 * - A percentage floors `owned * pct / 100`, then snaps down to a valid block.
 */
export function shortcutValue(
  owned: number,
  pct: ResourceShortcut,
  conversion: ResourceConversion
): number {
  const raw = pct === 'max' ? owned : Math.floor((owned * pct) / 100);
  return snapResourceConversionAmount(raw, conversion);
}

export function isSelectableShortcut(
  owned: number | null,
  pct: ResourceShortcut,
  conversion: ResourceConversion
): boolean {
  return owned !== null && shortcutValue(owned, pct, conversion) > 0;
}

export function activeShortcutIndex(
  currentAmount: number,
  owned: number | null,
  shortcuts: readonly ResourceShortcut[],
  conversion: ResourceConversion
): number {
  if (owned === null || currentAmount <= 0) {
    return -1;
  }

  for (let index = shortcuts.length - 1; index >= 0; index -= 1) {
    const amount = shortcutValue(owned, shortcuts[index], conversion);
    if (amount > 0 && amount === currentAmount) {
      return index;
    }
  }

  return -1;
}
