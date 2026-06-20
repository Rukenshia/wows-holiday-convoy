import {
  earningDays,
  holidayConvoyEvent,
  type ResourceConversion,
  type ResourceKind
} from './event';

export interface CalculatorInput {
  dailyBattles: number;
  daysPlayed: number;
  coal: number;
  steel: number;
  researchPoints: number;
  doubloonPacks: number;
}

export interface CalculatorResult {
  missionTokens: number;
  resourceTokens: Record<ResourceKind, number>;
  totalResourceTokens: number;
  grossTokens: number;
  doubloonPackCost: number;
  remainingTokens: number;
  leftoverCredits: number;
}

export interface TokenGoalInput {
  targetTokens: number;
  availableDays?: number;
  coal: number;
  steel: number;
  researchPoints: number;
  doubloonPacks: number;
  now?: Date;
}

export type TokenGoalStatus = 'covered' | 'playable' | 'impossible';

export interface TokenGoalPlan {
  status: TokenGoalStatus;
  targetTokens: number;
  availableDays: number;
  dailyBattles: number;
  dailyTokens: number;
  requiredMissionTokens: number;
  missionTokens: number;
  resourceTokens: Record<ResourceKind, number>;
  totalResourceTokens: number;
  grossTokens: number;
  doubloonPackCost: number;
  remainingTokens: number;
  leftoverTokens: number;
  missingTokens: number;
  daysNeeded: number;
}

export const defaultCalculatorInput: CalculatorInput = {
  dailyBattles: 5,
  daysPlayed: earningDays,
  coal: 0,
  steel: 0,
  researchPoints: 0,
  doubloonPacks: 0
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
  const remainingTokens = Math.max(0, grossTokens - doubloonPackCost);

  return {
    missionTokens,
    resourceTokens,
    totalResourceTokens,
    grossTokens,
    doubloonPackCost,
    remainingTokens,
    leftoverCredits: remainingTokens * holidayConvoyEvent.leftoverCreditRate
  };
}

export function planHolidayConvoyGoal(input: TokenGoalInput): TokenGoalPlan {
  const availableDays = clampWholeNumber(
    input.availableDays ?? getDefaultAvailableDays(input.now),
    0,
    earningDays
  );
  const targetTokens = Math.max(0, Math.floor(input.targetTokens));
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
  const doubloonPackCost =
    clampWholeNumber(
      input.doubloonPacks,
      0,
      holidayConvoyEvent.doubloonPacks.length
    ) * holidayConvoyEvent.doubloonPackTokenCost;
  const requiredMissionTokens = Math.max(
    0,
    targetTokens + doubloonPackCost - totalResourceTokens
  );

  if (requiredMissionTokens === 0) {
    return buildTokenGoalPlan({
      status: 'covered',
      targetTokens,
      availableDays,
      dailyBattles: 0,
      dailyTokens: 0,
      requiredMissionTokens,
      daysNeeded: 0,
      resourceTokens,
      totalResourceTokens,
      doubloonPackCost
    });
  }

  const battlePlan = holidayConvoyEvent.dailyBattleRewards.find((tier) => {
    const daysNeeded = Math.ceil(requiredMissionTokens / tier.tokens);
    return daysNeeded <= availableDays;
  });

  if (battlePlan !== undefined) {
    return buildTokenGoalPlan({
      status: 'playable',
      targetTokens,
      availableDays,
      dailyBattles: battlePlan.battles,
      dailyTokens: battlePlan.tokens,
      requiredMissionTokens,
      daysNeeded: Math.ceil(requiredMissionTokens / battlePlan.tokens),
      resourceTokens,
      totalResourceTokens,
      doubloonPackCost
    });
  }

  const maxBattlePlan = holidayConvoyEvent.dailyBattleRewards.at(-1);
  const dailyBattles = maxBattlePlan?.battles ?? 0;
  const dailyTokens = maxBattlePlan?.tokens ?? 0;

  return buildTokenGoalPlan({
    status: 'impossible',
    targetTokens,
    availableDays,
    dailyBattles,
    dailyTokens,
    requiredMissionTokens,
    daysNeeded: availableDays,
    resourceTokens,
    totalResourceTokens,
    doubloonPackCost
  });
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

function buildTokenGoalPlan({
  status,
  targetTokens,
  availableDays,
  dailyBattles,
  dailyTokens,
  requiredMissionTokens,
  daysNeeded,
  resourceTokens,
  totalResourceTokens,
  doubloonPackCost
}: {
  status: TokenGoalStatus;
  targetTokens: number;
  availableDays: number;
  dailyBattles: number;
  dailyTokens: number;
  requiredMissionTokens: number;
  daysNeeded: number;
  resourceTokens: Record<ResourceKind, number>;
  totalResourceTokens: number;
  doubloonPackCost: number;
}): TokenGoalPlan {
  const missionTokens = dailyTokens * daysNeeded;
  const grossTokens = totalResourceTokens + missionTokens;
  const remainingTokens = Math.max(0, grossTokens - doubloonPackCost);

  return {
    status,
    targetTokens,
    availableDays,
    dailyBattles,
    dailyTokens,
    requiredMissionTokens,
    missionTokens,
    resourceTokens,
    totalResourceTokens,
    grossTokens,
    doubloonPackCost,
    remainingTokens,
    leftoverTokens: Math.max(0, remainingTokens - targetTokens),
    missingTokens: Math.max(0, targetTokens - remainingTokens),
    daysNeeded
  };
}

function parseIsoDate(value: string): [number, number, number] {
  const [year, month, day] = value.split('-').map(Number);
  return [year, month - 1, day];
}
