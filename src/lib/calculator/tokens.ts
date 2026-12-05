import {
  earningDays,
  holidayConvoyEvent,
  type ResourceConversion,
  type ResourceKind
} from './event';
import {
  doubloonPackWindows,
  purchasableDoubloonPackUpdates
} from './doubloon-packs';
import { shipShopOffers } from '$lib/shop/generated-ship-offers';
import {
  DAY_MS,
  isoDateToUtcMs,
  utcDayStart,
  utcMsToIsoDate
} from '$lib/dates';

export interface CalculatorInput {
  startingTokens?: number;
  dailyBattles: number;
  daysPlayed: number;
  coal: number;
  steel: number;
  researchPoints: number;
  doubloonPacks: number;
  selectedShipIds?: readonly number[];
}

export interface CalculatorResult {
  startingTokens: number;
  missionTokens: number;
  resourceTokens: Record<ResourceKind, number>;
  totalResourceTokens: number;
  grossTokens: number;
  doubloonPackCost: number;
  shipPurchaseCost: number;
  remainingTokens: number;
  leftoverCredits: number;
}

export interface ProjectionInput {
  startingTokens?: number;
  battlesPerDay: number;
  paceMode: 'perWeek' | 'total';
  daysPerWeek?: number;
  totalDays?: number;
  coal: number;
  steel: number;
  researchPoints: number;
  /**
   * Updates whose doubloon packs the player plans to buy. Packs whose update
   * has already ended are ignored.
   */
  doubloonPackUpdates?: readonly string[];
  selectedShipIds?: readonly number[];
  now?: Date;
}

export interface EarningsProjection {
  startingTokens: number;
  effectivePlayDays: number;
  missionTokens: number;
  resourceTokens: Record<ResourceKind, number>;
  totalResourceTokens: number;
  grossTokens: number;
  doubloonPackCost: number;
  shipPurchaseCost: number;
}

export interface ProjectionResult extends EarningsProjection {
  projectedTokens: number;
  leftoverCredits: number;
  purchaseSchedule: PurchaseSchedule;
}

export interface ScheduledPurchase {
  kind: 'ship' | 'doubloonPack';
  key: string;
  name: string;
  tokenCost: number;
  releaseDate?: string;
  expiresOn?: string;
  dateIsApproximate?: boolean;
  affordable: boolean;
  elapsedDays: number | null;
  dateIso: string | null;
  balanceBefore: number | null;
  balanceAfter: number | null;
}

export interface PurchaseSchedule {
  purchases: ScheduledPurchase[];
  spentTokens: number;
  unaffordableTokens: number;
}

interface PurchaseRequest {
  kind: 'ship' | 'doubloonPack';
  key: string;
  name: string;
  tokenCost: number;
  releaseDate?: string;
  expiresOn?: string;
  dateIsApproximate?: boolean;
}

export function calculateDailyTokens(dailyBattles: number): number {
  const reward = [...holidayConvoyEvent.dailyBattleRewards]
    .sort((a, b) => b.battles - a.battles)
    .find((tier) => dailyBattles >= tier.battles);

  return reward?.tokens ?? 0;
}

export function calculateMissionTokens(
  dailyBattles: number,
  daysPlayed: number
): number {
  return (
    calculateDailyTokens(dailyBattles) *
    clampWholeNumber(daysPlayed, 0, earningDays)
  );
}

export function calculateResourceTokens(
  amount: number,
  conversion: ResourceConversion
): number {
  const eligibleAmount = snapResourceConversionAmount(amount, conversion);

  if (eligibleAmount === 0) {
    return 0;
  }

  return (
    Math.floor(eligibleAmount / conversion.resourceAmount) * conversion.tokens
  );
}

export function snapResourceConversionAmount(
  amount: number,
  conversion: ResourceConversion
): number {
  const cappedAmount =
    conversion.maximumResourceAmount === undefined
      ? amount
      : Math.min(amount, conversion.maximumResourceAmount);
  const wholeAmount = Number.isFinite(cappedAmount)
    ? Math.max(0, Math.floor(cappedAmount))
    : 0;

  if (wholeAmount < conversion.minimumResourceAmount) {
    return 0;
  }

  return (
    Math.floor(wholeAmount / conversion.minimumResourceAmount) *
    conversion.minimumResourceAmount
  );
}

export function calculateHolidayConvoy(
  input: CalculatorInput
): CalculatorResult {
  const startingTokens = clampWholeNumber(
    input.startingTokens ?? 0,
    0,
    Number.MAX_SAFE_INTEGER
  );
  const missionTokens = calculateMissionTokens(
    input.dailyBattles,
    input.daysPlayed
  );
  const resourceTokens = {
    coal: calculateResourceTokens(
      input.coal,
      holidayConvoyEvent.resourceConversions.coal
    ),
    steel: calculateResourceTokens(
      input.steel,
      holidayConvoyEvent.resourceConversions.steel
    ),
    researchPoints: calculateResourceTokens(
      input.researchPoints,
      holidayConvoyEvent.resourceConversions.researchPoints
    )
  };
  const totalResourceTokens =
    resourceTokens.coal + resourceTokens.steel + resourceTokens.researchPoints;
  const grossTokens = startingTokens + missionTokens + totalResourceTokens;
  const doubloonPackCost =
    clampWholeNumber(
      input.doubloonPacks,
      0,
      holidayConvoyEvent.doubloonPacks.length
    ) * holidayConvoyEvent.doubloonPackTokenCost;
  const shipPurchaseCost = calculateShipPurchaseCost(
    input.selectedShipIds ?? []
  );
  const remainingTokens = Math.max(
    0,
    grossTokens - doubloonPackCost - shipPurchaseCost
  );

  return {
    startingTokens,
    missionTokens,
    resourceTokens,
    totalResourceTokens,
    grossTokens,
    doubloonPackCost,
    shipPurchaseCost,
    remainingTokens,
    leftoverCredits: remainingTokens * holidayConvoyEvent.leftoverCreditRate
  };
}

export function calculateShipPurchaseCost(
  selectedShipIds: readonly number[]
): number {
  const selected = new Set(selectedShipIds);
  return shipShopOffers.reduce(
    (total, offer) => total + (selected.has(offer.id) ? offer.tokenCost : 0),
    0
  );
}

/** Tokens the schedule actually spends on purchases of one kind. */
export function scheduledSpend(
  purchases: readonly ScheduledPurchase[],
  kind: ScheduledPurchase['kind']
): number {
  return purchases.reduce(
    (total, purchase) =>
      purchase.kind === kind && purchase.affordable
        ? total + purchase.tokenCost
        : total,
    0
  );
}

export function schedulePurchases(input: ProjectionInput): PurchaseSchedule {
  const purchases = buildPurchaseRequests(input);
  const availableDays = getDefaultAvailableDays(input.now);
  const daysPerWeek = clampDaysPerWeek(input.daysPerWeek);
  const effectivePlayDays = calculateEffectivePlayDays(
    input,
    availableDays,
    daysPerWeek
  );
  const playDaysAfter = createPlayDaysAfter(
    input.paceMode,
    daysPerWeek,
    effectivePlayDays
  );
  const dailyTokens = calculateDailyTokens(input.battlesPerDay);
  const base = calculateHolidayConvoy({
    startingTokens: input.startingTokens,
    dailyBattles: input.battlesPerDay,
    daysPlayed: 0,
    coal: input.coal,
    steel: input.steel,
    researchPoints: input.researchPoints,
    doubloonPacks: 0,
    selectedShipIds: []
  });
  const earnedTokensAt = (elapsedDays: number): number =>
    base.startingTokens +
    base.totalResourceTokens +
    dailyTokens * playDaysAfter(elapsedDays);

  let cursor = 0;
  let spentTokens = 0;
  let unaffordableTokens = 0;
  const scheduled = purchases.map((purchase): ScheduledPurchase => {
    let scheduledDay: number | null = null;
    const firstEligibleDay =
      purchase.releaseDate === undefined
        ? cursor
        : Math.max(cursor, elapsedDayForDate(purchase.releaseDate, input.now));
    const lastEligibleDay =
      purchase.expiresOn === undefined
        ? availableDays
        : Math.min(
            availableDays,
            elapsedDayForDeadline(purchase.expiresOn, input.now)
          );
    for (
      let elapsedDays = firstEligibleDay;
      elapsedDays <= lastEligibleDay;
      elapsedDays += 1
    ) {
      if (earnedTokensAt(elapsedDays) - spentTokens >= purchase.tokenCost) {
        scheduledDay = elapsedDays;
        break;
      }
    }

    if (scheduledDay === null) {
      unaffordableTokens += purchase.tokenCost;
      return {
        ...purchase,
        affordable: false,
        elapsedDays: null,
        dateIso: null,
        balanceBefore: null,
        balanceAfter: null
      };
    }

    const balanceBefore = earnedTokensAt(scheduledDay) - spentTokens;
    spentTokens += purchase.tokenCost;
    cursor = scheduledDay;

    return {
      ...purchase,
      affordable: true,
      elapsedDays: scheduledDay,
      dateIso: dateIsoForElapsedDay(scheduledDay, input.now),
      balanceBefore,
      balanceAfter: balanceBefore - purchase.tokenCost
    };
  });

  return {
    purchases: scheduled,
    spentTokens,
    unaffordableTokens
  };
}

/**
 * Token earnings for a plan, without scheduling purchases. Cheap enough to run
 * once per candidate when searching for a recommendation.
 */
export function projectEarnings(input: ProjectionInput): EarningsProjection {
  const availableDays = getDefaultAvailableDays(input.now);
  const daysPerWeek = clampDaysPerWeek(input.daysPerWeek);
  const effectivePlayDays = calculateEffectivePlayDays(
    input,
    availableDays,
    daysPerWeek
  );

  const projection = calculateHolidayConvoy({
    startingTokens: input.startingTokens,
    dailyBattles: input.battlesPerDay,
    daysPlayed: effectivePlayDays,
    coal: input.coal,
    steel: input.steel,
    researchPoints: input.researchPoints,
    doubloonPacks: purchasableDoubloonPackUpdates(
      input.doubloonPackUpdates ?? [],
      input.now
    ).length,
    selectedShipIds: input.selectedShipIds ?? []
  });

  return {
    startingTokens: projection.startingTokens,
    effectivePlayDays,
    missionTokens: projection.missionTokens,
    resourceTokens: projection.resourceTokens,
    totalResourceTokens: projection.totalResourceTokens,
    grossTokens: projection.grossTokens,
    doubloonPackCost: projection.doubloonPackCost,
    shipPurchaseCost: projection.shipPurchaseCost
  };
}

export function projectHolidayConvoy(input: ProjectionInput): ProjectionResult {
  const earnings = projectEarnings(input);
  const purchaseSchedule = schedulePurchases(input);
  const projectedTokens = earnings.grossTokens - purchaseSchedule.spentTokens;

  return {
    ...earnings,
    projectedTokens,
    leftoverCredits: projectedTokens * holidayConvoyEvent.leftoverCreditRate,
    purchaseSchedule
  };
}

export interface TimelinePoint {
  dateIso: string;
  playDaysElapsed: number;
  cumulativeTokens: number;
}

/**
 * Projects net tokens over the remaining event calendar, for charting.
 *
 * Point semantics: converted resources add a zero-token point just before the
 * reference start date, then jump to the converted resource balance on the
 * start date. Purchase days include a point before spending and one point after
 * each purchase, so the chart shows a vertical drop at the marker date. Every
 * later point represents the end of `c` elapsed calendar days. Weekly pacing
 * assumes the first `daysPerWeek` days of each week are played, matching the
 * reach-date projection. The final point always equals
 * `projectHolidayConvoy(input).projectedTokens`.
 */
export function projectTokenTimeline(
  input: ProjectionInput,
  options: { sampleEveryDays?: number } = {}
): TimelinePoint[] {
  const sampleEveryDays = Math.max(1, options.sampleEveryDays ?? 7);
  const availableDays = getDefaultAvailableDays(input.now);
  const daysPerWeek = clampDaysPerWeek(input.daysPerWeek);
  const dailyTokens = calculateDailyTokens(input.battlesPerDay);
  const purchaseSchedule = schedulePurchases(input);

  const base = calculateHolidayConvoy({
    startingTokens: input.startingTokens,
    dailyBattles: input.battlesPerDay,
    daysPlayed: 0,
    coal: input.coal,
    steel: input.steel,
    researchPoints: input.researchPoints,
    doubloonPacks: 0,
    selectedShipIds: []
  });

  const effectivePlayDays = calculateEffectivePlayDays(
    input,
    availableDays,
    daysPerWeek
  );
  const playDaysAfter = createPlayDaysAfter(
    input.paceMode,
    daysPerWeek,
    effectivePlayDays
  );
  const spentBeforeDay = (elapsedDays: number): number =>
    purchaseSchedule.purchases.reduce(
      (total, purchase) =>
        purchase.affordable &&
        purchase.elapsedDays !== null &&
        purchase.elapsedDays < elapsedDays
          ? total + purchase.tokenCost
          : total,
      0
    );
  const spentByDay = (elapsedDays: number): number =>
    spentBeforeDay(elapsedDays) +
    purchaseSchedule.purchases.reduce(
      (total, purchase) =>
        purchase.affordable &&
        purchase.elapsedDays !== null &&
        purchase.elapsedDays === elapsedDays
          ? total + purchase.tokenCost
          : total,
      0
    );

  const pointAt = (elapsedDays: number, spentTokens: number): TimelinePoint => {
    const playDaysElapsed = playDaysAfter(elapsedDays);

    return {
      dateIso: dateIsoForElapsedDay(elapsedDays, input.now),
      playDaysElapsed,
      cumulativeTokens: Math.max(
        0,
        base.startingTokens +
          base.totalResourceTokens +
          dailyTokens * playDaysElapsed -
          spentTokens
      )
    };
  };

  if (availableDays === 0) {
    return [pointAt(0, spentByDay(0))];
  }

  const elapsedDaysToSample = new Set<number>([
    0,
    ...purchaseSchedule.purchases.flatMap((purchase) =>
      purchase.affordable && purchase.elapsedDays !== null
        ? [purchase.elapsedDays]
        : []
    )
  ]);
  for (
    let elapsedDays = sampleEveryDays;
    elapsedDays < availableDays;
    elapsedDays += sampleEveryDays
  ) {
    elapsedDaysToSample.add(elapsedDays);
  }
  elapsedDaysToSample.add(availableDays);

  const points = [...elapsedDaysToSample]
    .sort((a, b) => a - b)
    .flatMap((elapsedDays) => {
      const purchasesOnDay = purchaseSchedule.purchases.filter(
        (purchase) =>
          purchase.affordable &&
          purchase.elapsedDays !== null &&
          purchase.elapsedDays === elapsedDays
      );

      if (purchasesOnDay.length === 0) {
        return [pointAt(elapsedDays, spentByDay(elapsedDays))];
      }

      let spentTokens = spentBeforeDay(elapsedDays);
      const points = [pointAt(elapsedDays, spentTokens)];
      for (const purchase of purchasesOnDay) {
        spentTokens += purchase.tokenCost;
        points.push(pointAt(elapsedDays, spentTokens));
      }
      return points;
    });

  return base.totalResourceTokens > 0
    ? [
        {
          dateIso: dateIsoBeforeReferenceStart(input.now),
          playDaysElapsed: 0,
          cumulativeTokens: base.startingTokens
        },
        ...points
      ]
    : points;
}

function clampDaysPerWeek(value = 7): number {
  return Math.min(Math.max(Math.floor(value), 1), 7);
}

function buildPurchaseRequests(input: ProjectionInput): PurchaseRequest[] {
  const shipOffersById = new Map(
    shipShopOffers.map((offer) => [offer.id, offer])
  );
  const seenShipIds = new Set<number>();
  const shipPurchases = (input.selectedShipIds ?? [])
    .flatMap((shipId) => {
      if (seenShipIds.has(shipId)) {
        return [];
      }

      seenShipIds.add(shipId);
      const offer = shipOffersById.get(shipId);
      return offer === undefined ? [] : [offer];
    })
    .map(
      (offer): PurchaseRequest => ({
        kind: 'ship',
        key: `ship-${offer.id}`,
        name: offer.name,
        tokenCost: offer.tokenCost,
        releaseDate: offer.releaseDate
      })
    );
  const packUpdates = new Set(
    purchasableDoubloonPackUpdates(input.doubloonPackUpdates ?? [], input.now)
  );
  const packPurchases = doubloonPackWindows
    .filter((pack) => packUpdates.has(pack.update))
    .map(
      (pack): PurchaseRequest => ({
        kind: 'doubloonPack',
        key: `pack-${pack.index}`,
        name: `Doubloon pack (${pack.update})`,
        tokenCost: pack.tokenCost,
        releaseDate: pack.opensOn,
        expiresOn: pack.closesOn,
        dateIsApproximate: pack.dateIsApproximate
      })
    );

  // Packs disappear when their update ends. Treat them as deadlines ahead of
  // the non-expiring ship goals so the schedule never spends their tokens on a
  // ship first and then recommends buying an expired pack later.
  return [...packPurchases, ...shipPurchases];
}

function calculateEffectivePlayDays(
  input: ProjectionInput,
  availableDays: number,
  daysPerWeek: number
): number {
  return input.paceMode === 'perWeek'
    ? Math.min(availableDays, Math.floor((availableDays / 7) * daysPerWeek))
    : clampWholeNumber(input.totalDays ?? 0, 0, availableDays);
}

function createPlayDaysAfter(
  paceMode: ProjectionInput['paceMode'],
  daysPerWeek: number,
  effectivePlayDays: number
): (elapsedDays: number) => number {
  return (elapsedDays: number): number => {
    const uncapped =
      paceMode === 'perWeek'
        ? Math.floor(elapsedDays / 7) * daysPerWeek +
          Math.min(elapsedDays % 7, daysPerWeek)
        : elapsedDays;

    return Math.min(effectivePlayDays, uncapped);
  };
}

function dateIsoForElapsedDay(elapsedDays: number, now?: Date): string {
  const dateOffset = Math.max(0, elapsedDays - 1);
  return utcMsToIsoDate(getReferenceStartUtc(now) + dateOffset * DAY_MS);
}

function dateIsoBeforeReferenceStart(now?: Date): string {
  return utcMsToIsoDate(getReferenceStartUtc(now) - DAY_MS);
}

function elapsedDayForDate(dateIso: string, now?: Date): number {
  const target = isoDateToUtcMs(dateIso);
  const referenceStart = getReferenceStartUtc(now);
  if (target <= referenceStart) {
    return 0;
  }

  return Math.floor((target - referenceStart) / DAY_MS) + 1;
}

function elapsedDayForDeadline(dateIso: string, now?: Date): number {
  const target = isoDateToUtcMs(dateIso);
  return target < getReferenceStartUtc(now)
    ? -1
    : elapsedDayForDate(dateIso, now);
}

function getReferenceStartUtc(now = new Date()): number {
  const start = isoDateToUtcMs(holidayConvoyEvent.earningPeriod.startsOn);
  return Math.max(start, utcDayStart(now));
}

export function getDefaultAvailableDays(now = new Date()): number {
  const start = isoDateToUtcMs(holidayConvoyEvent.earningPeriod.startsOn);
  const end = isoDateToUtcMs(holidayConvoyEvent.earningPeriod.endsOn);
  const today = utcDayStart(now);

  if (today < start) {
    return earningDays;
  }

  if (today > end) {
    return 0;
  }

  return Math.floor((end - today) / DAY_MS) + 1;
}

export function clampWholeNumber(
  value: number,
  min: number,
  max: number
): number {
  return Math.min(Math.max(Math.floor(value), min), max);
}
