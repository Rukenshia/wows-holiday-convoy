import {
  earningDays,
  holidayConvoyEvent,
  type ResourceConversion,
  type ResourceKind
} from './event';
import { shipShopOffers } from '$lib/shop/generated-ship-offers';

export interface CalculatorInput {
  dailyBattles: number;
  daysPlayed: number;
  coal: number;
  steel: number;
  researchPoints: number;
  doubloonPacks: number;
  selectedShipIds?: readonly number[];
}

export interface CalculatorResult {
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
  battlesPerDay: number;
  paceMode: 'perWeek' | 'total';
  daysPerWeek?: number;
  totalDays?: number;
  coal: number;
  steel: number;
  researchPoints: number;
  doubloonPacks: number;
  selectedShipIds?: readonly number[];
  targetTokens?: number;
  now?: Date;
}

export type GoalStatus = 'covered' | 'reachable' | 'short';

export interface GoalProjection {
  status: GoalStatus;
  requiredMissionTokens: number;
  playDaysNeeded: number;
  weeksNeeded: number;
  reachDateIso: string | null;
  surplusTokens: number;
  shortfallTokens: number;
}

export interface ProjectionResult {
  effectivePlayDays: number;
  missionTokens: number;
  resourceTokens: Record<ResourceKind, number>;
  totalResourceTokens: number;
  grossTokens: number;
  doubloonPackCost: number;
  shipPurchaseCost: number;
  projectedTokens: number;
  leftoverCredits: number;
  purchaseSchedule: PurchaseSchedule;
  goal: GoalProjection | null;
}

export interface ScheduledPurchase {
  kind: 'ship' | 'doubloonPack';
  key: string;
  name: string;
  tokenCost: number;
  affordable: boolean;
  elapsedDays: number | null;
  dateIso: string | null;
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
}

export const defaultCalculatorInput: CalculatorInput = {
  dailyBattles: 5,
  daysPlayed: earningDays,
  coal: 0,
  steel: 0,
  researchPoints: 0,
  doubloonPacks: 0,
  selectedShipIds: []
};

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
  const cappedAmount =
    conversion.maximumResourceAmount === undefined
      ? amount
      : Math.min(amount, conversion.maximumResourceAmount);
  const eligibleAmount = Math.max(0, Math.floor(cappedAmount));

  if (eligibleAmount < conversion.minimumResourceAmount) {
    return 0;
  }

  return (
    Math.floor(eligibleAmount / conversion.resourceAmount) * conversion.tokens
  );
}

export function calculateHolidayConvoy(
  input: CalculatorInput
): CalculatorResult {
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
  const grossTokens = missionTokens + totalResourceTokens;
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
    dailyBattles: input.battlesPerDay,
    daysPlayed: 0,
    coal: input.coal,
    steel: input.steel,
    researchPoints: input.researchPoints,
    doubloonPacks: 0,
    selectedShipIds: []
  });
  const earnedTokensAt = (elapsedDays: number): number =>
    base.totalResourceTokens + dailyTokens * playDaysAfter(elapsedDays);

  let cursor = 0;
  let spentTokens = 0;
  let unaffordableTokens = 0;
  const scheduled = purchases.map((purchase): ScheduledPurchase => {
    let scheduledDay: number | null = null;
    for (
      let elapsedDays = cursor;
      elapsedDays <= availableDays;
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
        balanceAfter: null
      };
    }

    spentTokens += purchase.tokenCost;
    cursor = scheduledDay;

    return {
      ...purchase,
      affordable: true,
      elapsedDays: scheduledDay,
      dateIso: dateIsoForElapsedDay(scheduledDay, input.now),
      balanceAfter: earnedTokensAt(scheduledDay) - spentTokens
    };
  });

  return {
    purchases: scheduled,
    spentTokens,
    unaffordableTokens
  };
}

export function projectHolidayConvoy(input: ProjectionInput): ProjectionResult {
  const availableDays = getDefaultAvailableDays(input.now);
  const daysPerWeek = clampDaysPerWeek(input.daysPerWeek);
  const effectivePlayDays = calculateEffectivePlayDays(
    input,
    availableDays,
    daysPerWeek
  );

  const projection = calculateHolidayConvoy({
    dailyBattles: input.battlesPerDay,
    daysPlayed: effectivePlayDays,
    coal: input.coal,
    steel: input.steel,
    researchPoints: input.researchPoints,
    doubloonPacks: input.doubloonPacks,
    selectedShipIds: input.selectedShipIds ?? []
  });
  const purchaseSchedule = schedulePurchases(input);
  const projectedTokens = projection.grossTokens - purchaseSchedule.spentTokens;

  const goal =
    input.targetTokens === undefined
      ? null
      : projectGoal({
          targetTokens: Math.max(0, Math.floor(input.targetTokens)),
          battlesPerDay: input.battlesPerDay,
          paceMode: input.paceMode,
          daysPerWeek,
          effectivePlayDays,
          totalResourceTokens: projection.totalResourceTokens,
          purchaseCost: purchaseSchedule.spentTokens,
          projectedTokens,
          now: input.now
        });

  return {
    effectivePlayDays,
    missionTokens: projection.missionTokens,
    resourceTokens: projection.resourceTokens,
    totalResourceTokens: projection.totalResourceTokens,
    grossTokens: projection.grossTokens,
    doubloonPackCost: projection.doubloonPackCost,
    shipPurchaseCost: projection.shipPurchaseCost,
    projectedTokens,
    leftoverCredits: projectedTokens * holidayConvoyEvent.leftoverCreditRate,
    purchaseSchedule,
    goal
  };
}

function projectGoal({
  targetTokens,
  battlesPerDay,
  paceMode,
  daysPerWeek,
  effectivePlayDays,
  totalResourceTokens,
  purchaseCost,
  projectedTokens,
  now
}: {
  targetTokens: number;
  battlesPerDay: number;
  paceMode: 'perWeek' | 'total';
  daysPerWeek: number;
  effectivePlayDays: number;
  totalResourceTokens: number;
  purchaseCost: number;
  projectedTokens: number;
  now?: Date;
}): GoalProjection {
  const requiredMissionTokens = Math.max(
    0,
    targetTokens + purchaseCost - totalResourceTokens
  );
  const surplusTokens = Math.max(0, projectedTokens - targetTokens);
  const shortfallTokens = Math.max(0, targetTokens - projectedTokens);

  if (requiredMissionTokens === 0) {
    return {
      status: 'covered',
      requiredMissionTokens,
      playDaysNeeded: 0,
      weeksNeeded: 0,
      reachDateIso: null,
      surplusTokens,
      shortfallTokens
    };
  }

  const dailyTokens = calculateDailyTokens(battlesPerDay);
  if (dailyTokens === 0) {
    return {
      status: 'short',
      requiredMissionTokens,
      playDaysNeeded: 0,
      weeksNeeded: 0,
      reachDateIso: null,
      surplusTokens,
      shortfallTokens
    };
  }

  const playDaysNeeded = Math.ceil(requiredMissionTokens / dailyTokens);
  const fits = playDaysNeeded <= effectivePlayDays;
  const weeksNeeded = paceMode === 'perWeek' ? playDaysNeeded / daysPerWeek : 0;
  const reachDateIso =
    fits && paceMode === 'perWeek'
      ? computeReachDateIso(playDaysNeeded, daysPerWeek, now)
      : null;

  return {
    status: fits ? 'reachable' : 'short',
    requiredMissionTokens,
    playDaysNeeded,
    weeksNeeded,
    reachDateIso,
    surplusTokens,
    shortfallTokens
  };
}

export type GoalPaceAdvice =
  | { kind: 'moreDays'; daysPerWeek: number; extraDaysPerWeek: number }
  | { kind: 'moreTotalDays'; totalDays: number; extraDays: number }
  | { kind: 'moreBattles'; battlesPerDay: number; tokensPerDay: number };

/**
 * Suggests the smallest single pace change that turns a short goal into a
 * reachable one: first more play days at the current battle tier, then a
 * higher battle tier at the current days. Returns null when the goal is
 * absent, already met, or no single adjustment closes the gap.
 */
export function adviseGoalPace(input: ProjectionInput): GoalPaceAdvice | null {
  const projection = projectHolidayConvoy(input);
  if (projection.goal === null || projection.goal.status !== 'short') {
    return null;
  }

  const availableDays = getDefaultAvailableDays(input.now);
  const requiredMissionTokens = projection.goal.requiredMissionTokens;
  const dailyTokens = calculateDailyTokens(input.battlesPerDay);
  const effectiveDaysFor = (daysPerWeek: number): number =>
    Math.min(availableDays, Math.floor((availableDays / 7) * daysPerWeek));

  if (dailyTokens > 0) {
    if (input.paceMode === 'perWeek') {
      const currentDaysPerWeek = clampDaysPerWeek(input.daysPerWeek);
      for (
        let daysPerWeek = currentDaysPerWeek + 1;
        daysPerWeek <= 7;
        daysPerWeek += 1
      ) {
        if (
          effectiveDaysFor(daysPerWeek) * dailyTokens >=
          requiredMissionTokens
        ) {
          return {
            kind: 'moreDays',
            daysPerWeek,
            extraDaysPerWeek: daysPerWeek - currentDaysPerWeek
          };
        }
      }
    } else {
      const currentTotalDays = clampWholeNumber(
        input.totalDays ?? 0,
        0,
        availableDays
      );
      const totalDays = Math.ceil(requiredMissionTokens / dailyTokens);
      if (totalDays > currentTotalDays && totalDays <= availableDays) {
        return {
          kind: 'moreTotalDays',
          totalDays,
          extraDays: totalDays - currentTotalDays
        };
      }
    }
  }

  const effectivePlayDays = projection.effectivePlayDays;
  const higherTiers = [...holidayConvoyEvent.dailyBattleRewards]
    .sort((a, b) => a.tokens - b.tokens)
    .filter((tier) => tier.tokens > dailyTokens);
  for (const tier of higherTiers) {
    if (effectivePlayDays * tier.tokens >= requiredMissionTokens) {
      return {
        kind: 'moreBattles',
        battlesPerDay: tier.battles,
        tokensPerDay: tier.tokens
      };
    }
  }

  return null;
}

export interface TimelinePoint {
  dateIso: string;
  playDaysElapsed: number;
  cumulativeTokens: number;
}

/**
 * Projects net tokens over the remaining event calendar, for charting.
 *
 * Point semantics: the first point sits on the reference start date with
 * zero play days (resources are counted upfront since they are already
 * owned); scheduled purchases are subtracted on the day they become
 * affordable. Every later point represents the end of `c` elapsed calendar
 * days. Weekly pacing assumes the first `daysPerWeek` days of each week are
 * played, matching the reach-date projection. The final point always equals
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
    dailyBattles: input.battlesPerDay,
    daysPlayed: 0,
    coal: input.coal,
    steel: input.steel,
    researchPoints: input.researchPoints,
    doubloonPacks: input.doubloonPacks,
    selectedShipIds: input.selectedShipIds ?? []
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
  const spentByDay = (elapsedDays: number): number =>
    purchaseSchedule.purchases.reduce(
      (total, purchase) =>
        purchase.affordable &&
        purchase.elapsedDays !== null &&
        purchase.elapsedDays <= elapsedDays
          ? total + purchase.tokenCost
          : total,
      0
    );

  const pointAt = (elapsedDays: number): TimelinePoint => {
    const playDaysElapsed = playDaysAfter(elapsedDays);

    return {
      dateIso: dateIsoForElapsedDay(elapsedDays, input.now),
      playDaysElapsed,
      cumulativeTokens: Math.max(
        0,
        base.totalResourceTokens +
          dailyTokens * playDaysElapsed -
          spentByDay(elapsedDays)
      )
    };
  };

  if (availableDays === 0) {
    return [pointAt(0)];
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

  return [...elapsedDaysToSample].sort((a, b) => a - b).map(pointAt);
}

function clampDaysPerWeek(value = 7): number {
  return Math.min(Math.max(Math.floor(value), 1), 7);
}

function buildPurchaseRequests(input: ProjectionInput): PurchaseRequest[] {
  const selectedShipIds = new Set(input.selectedShipIds ?? []);
  const shipPurchases = shipShopOffers
    .filter((offer) => selectedShipIds.has(offer.id))
    .map(
      (offer): PurchaseRequest => ({
        kind: 'ship',
        key: `ship-${offer.id}`,
        name: offer.name,
        tokenCost: offer.tokenCost
      })
    );
  const packCount = clampWholeNumber(
    input.doubloonPacks,
    0,
    holidayConvoyEvent.doubloonPacks.length
  );
  const packPurchases = holidayConvoyEvent.doubloonPacks
    .slice(0, packCount)
    .map(
      (pack, index): PurchaseRequest => ({
        kind: 'doubloonPack',
        key: `pack-${index}`,
        name: `Doubloon pack (${pack.update})`,
        tokenCost: holidayConvoyEvent.doubloonPackTokenCost
      })
    );

  return [...shipPurchases, ...packPurchases];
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

function computeReachDateIso(
  playDaysNeeded: number,
  daysPerWeek: number,
  now?: Date
): string {
  const calendarDaysNeeded =
    Math.floor(playDaysNeeded / daysPerWeek) * 7 +
    (playDaysNeeded % daysPerWeek);
  const reachUtc =
    getReferenceStartUtc(now) + (calendarDaysNeeded - 1) * 86_400_000;
  return new Date(reachUtc).toISOString().slice(0, 10);
}

function dateIsoForElapsedDay(elapsedDays: number, now?: Date): string {
  const dateOffset = Math.max(0, elapsedDays - 1);
  return new Date(getReferenceStartUtc(now) + dateOffset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function getReferenceStartUtc(now = new Date()): number {
  const start = Date.UTC(
    ...parseIsoDate(holidayConvoyEvent.earningPeriod.startsOn)
  );
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  return Math.max(start, today);
}

export function getDefaultAvailableDays(now = new Date()): number {
  const start = Date.UTC(
    ...parseIsoDate(holidayConvoyEvent.earningPeriod.startsOn)
  );
  const end = Date.UTC(
    ...parseIsoDate(holidayConvoyEvent.earningPeriod.endsOn)
  );
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );

  if (today < start) {
    return earningDays;
  }

  if (today > end) {
    return 0;
  }

  return Math.floor((end - today) / 86_400_000) + 1;
}

export function clampWholeNumber(
  value: number,
  min: number,
  max: number
): number {
  return Math.min(Math.max(Math.floor(value), min), max);
}

function parseIsoDate(value: string): [number, number, number] {
  const [year, month, day] = value.split('-').map(Number);
  return [year, month - 1, day];
}
