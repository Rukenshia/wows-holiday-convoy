import { holidayConvoyEvent } from './event';

/**
 * What the player wants to do with one update's doubloon pack. A pack that is
 * not in the record is skipped.
 *
 * - `planned`: buy it with future tokens; counts toward the goal while the
 *   pack can still be bought.
 * - `bought`: already bought, so the current token balance already reflects
 *   it; never counts toward the goal again.
 */
export type DoubloonPackChoice = 'planned' | 'bought';
export type DoubloonPackChoices = Partial<Record<string, DoubloonPackChoice>>;
export type DoubloonPackAvailability = 'upcoming' | 'available' | 'expired';

export interface DoubloonPackWindow {
  index: number;
  update: string;
  tokenCost: number;
  opensOn: string;
  /** Last day the pack can be bought (inclusive). */
  closesOn: string;
  dateIsApproximate: boolean;
}

const DAY_MS = 86_400_000;

export const doubloonPackWindows: readonly DoubloonPackWindow[] =
  holidayConvoyEvent.doubloonPacks.map((pack, index, packs) => ({
    index,
    update: pack.update,
    tokenCost: pack.tokenCost,
    opensOn: pack.releaseDate,
    closesOn:
      index + 1 < packs.length
        ? isoDateBefore(packs[index + 1].releaseDate)
        : holidayConvoyEvent.spendingPeriod.endsOn,
    dateIsApproximate: pack.releaseDateApproximate
  }));

const knownUpdates = new Set(doubloonPackWindows.map((pack) => pack.update));

export function isDoubloonPackUpdate(value: unknown): value is string {
  return typeof value === 'string' && knownUpdates.has(value);
}

export function doubloonPackAvailability(
  pack: Pick<DoubloonPackWindow, 'opensOn' | 'closesOn'>,
  now = new Date()
): DoubloonPackAvailability {
  const today = utcDay(now);
  if (today < parseIsoDateUtc(pack.opensOn)) {
    return 'upcoming';
  }

  return today > parseIsoDateUtc(pack.closesOn) ? 'expired' : 'available';
}

/**
 * Updates of planned packs that can still be bought, in release order.
 * Bought, skipped, and missed (planned but expired) packs are left out.
 */
export function purchasableDoubloonPackUpdates(
  updates: readonly string[],
  now?: Date
): string[] {
  const wanted = new Set(updates);
  return doubloonPackWindows
    .filter(
      (pack) =>
        wanted.has(pack.update) &&
        doubloonPackAvailability(pack, now) !== 'expired'
    )
    .map((pack) => pack.update);
}

export function plannedDoubloonPackUpdates(
  choices: DoubloonPackChoices
): string[] {
  return doubloonPackWindows
    .filter((pack) => choices[pack.update] === 'planned')
    .map((pack) => pack.update);
}

/**
 * Plans saved before per-pack choices stored a plain count. Read it as "this
 * many of the packs still on offer", which is what the count meant to most
 * people; expired packs used to eat into it without ever being affordable.
 */
export function migrateLegacyDoubloonPackCount(
  count: number,
  now?: Date
): DoubloonPackChoices {
  const choices: DoubloonPackChoices = {};
  const remaining = doubloonPackWindows.filter(
    (pack) => doubloonPackAvailability(pack, now) !== 'expired'
  );
  for (const pack of remaining.slice(0, Math.max(0, Math.floor(count)))) {
    choices[pack.update] = 'planned';
  }

  return choices;
}

function isoDateBefore(dateIso: string): string {
  return new Date(parseIsoDateUtc(dateIso) - DAY_MS).toISOString().slice(0, 10);
}

function parseIsoDateUtc(value: string): number {
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function utcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
