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

export function clampWholeNumber(
  value: number,
  min: number,
  max: number
): number {
  return Math.min(Math.max(Math.floor(value), min), max);
}
