import {
  holidayConvoyEvent,
  type ResourceConversion,
  type ResourceKind
} from './event';
import {
  plannedDoubloonPackUpdates,
  purchasableDoubloonPackUpdates
} from './doubloon-packs';
import {
  calculateResourceTokens,
  calculateShipPurchaseCost,
  clampWholeNumber,
  getDefaultAvailableDays,
  projectEarnings,
  projectHolidayConvoy,
  snapResourceConversionAmount,
  type EarningsProjection,
  type ScheduledPurchase
} from './tokens';
import {
  battleStylePresets,
  toProjectionInput,
  type BattleStyle,
  type PlanInputs
} from '$lib/plans/model';

export interface ResourceAmounts {
  coal: number;
  steel: number;
  researchPoints: number;
}

export interface PlayMoreRecommendation {
  kind: 'battleTier' | 'daysPerWeek' | 'totalDays';
  addedTokens: number;
  closesGap: boolean;
  lastGoalDateIso: string | null;
  targetDailyBattles?: number;
  targetBattleStyle?: BattleStyle;
  targetDaysPerWeek?: number;
  targetTotalDays?: number;
}

export interface ConversionOption {
  resource: ResourceKind;
  amount: number;
  additionalAmount: number;
  addedTokens: number;
  closesGap: boolean;
  remainingTokens: number;
}

export interface ConversionRecommendation {
  mode: 'single' | 'ownedMix';
  options: ConversionOption[];
  mix: ConversionOption[];
  setAmounts: ResourceAmounts;
  addedTokens: number;
  closesGap: boolean;
  remainingTokens: number;
}

export interface GapRecommendations {
  goalCost: number;
  gap: number;
  earnings: EarningsProjection;
  playMore: PlayMoreRecommendation | null;
  conversion: ConversionRecommendation | null;
}

export interface GapRecommendationOptions {
  now?: Date;
  startingTokens?: number;
  /** Earnings for `plan`, when the caller already has them. */
  earnings?: EarningsProjection;
}

interface PlayMoreCandidate extends PlayMoreRecommendation {
  changes: Partial<PlanInputs>;
}

const singleResourceOrder: ResourceKind[] = ['coal', 'steel', 'researchPoints'];
const ownedMixOrder: ResourceKind[] = ['coal', 'researchPoints', 'steel'];

/**
 * Tokens still to spend on the plan's goals. Bought packs are already paid
 * for, and missed packs (planned, but their update has ended) can no longer be
 * bought, so neither counts.
 */
export function goalCost(plan: PlanInputs, now?: Date): number {
  const packCount = purchasableDoubloonPackUpdates(
    plannedDoubloonPackUpdates(plan.doubloonPackChoices),
    now
  ).length;

  return (
    calculateShipPurchaseCost(plan.selectedShipIds) +
    packCount * holidayConvoyEvent.doubloonPackTokenCost
  );
}

export function buildGapRecommendations(
  plan: PlanInputs,
  options: GapRecommendationOptions = {}
): GapRecommendations {
  const { now, startingTokens = 0 } = options;
  const earnings =
    options.earnings ??
    projectEarnings(toGoalProjectionInput(plan, now, startingTokens));
  const cost = goalCost(plan, now);
  const gap = Math.max(0, cost - earnings.grossTokens);

  return {
    goalCost: cost,
    gap,
    earnings,
    playMore: recommendPlayMore(plan, gap, { ...options, earnings }),
    conversion: recommendConversion(plan, gap)
  };
}

export function recommendPlayMore(
  plan: PlanInputs,
  gap: number,
  options: GapRecommendationOptions = {}
): PlayMoreRecommendation | null {
  if (gap <= 0) {
    return null;
  }

  const { now, startingTokens = 0 } = options;
  const baseGrossTokens = (
    options.earnings ??
    projectEarnings(toGoalProjectionInput(plan, now, startingTokens))
  ).grossTokens;
  const targetCost = baseGrossTokens + gap;
  const candidates: PlayMoreCandidate[] = [];
  const currentBattles = Math.max(0, Math.floor(plan.dailyBattles));

  for (const preset of battleStylePresets) {
    if (preset.battles <= currentBattles) {
      continue;
    }

    candidates.push(
      buildPlayMoreCandidate(
        plan,
        {
          dailyBattles: preset.battles,
          battleStyle: preset.id
        },
        'battleTier',
        baseGrossTokens,
        targetCost,
        now,
        startingTokens
      )
    );
  }

  if (plan.paceMode === 'perWeek') {
    const currentDays = clampWholeNumber(plan.daysPerWeek, 1, 7);
    for (let days = currentDays + 1; days <= 7; days += 1) {
      candidates.push(
        buildPlayMoreCandidate(
          plan,
          { daysPerWeek: days },
          'daysPerWeek',
          baseGrossTokens,
          targetCost,
          now,
          startingTokens
        )
      );
    }
  } else {
    const availableDays = getDefaultAvailableDays(now);
    const currentTotal = clampWholeNumber(plan.totalDays, 0, availableDays);
    for (let days = currentTotal + 1; days <= availableDays; days += 1) {
      candidates.push(
        buildPlayMoreCandidate(
          plan,
          { totalDays: days },
          'totalDays',
          baseGrossTokens,
          targetCost,
          now,
          startingTokens
        )
      );
    }
  }

  const useful = candidates.filter((candidate) => candidate.addedTokens > 0);
  const sufficient = useful
    .filter((candidate) => candidate.closesGap)
    .sort((a, b) => a.addedTokens - b.addedTokens)[0];
  const chosen =
    sufficient ?? useful.sort((a, b) => b.addedTokens - a.addedTokens)[0];

  return chosen === undefined
    ? null
    : withLastGoalDate(chosen, plan, now, startingTokens);
}

export function recommendConversion(
  plan: PlanInputs,
  gap: number
): ConversionRecommendation | null {
  if (gap <= 0) {
    return null;
  }

  const setAmounts = resourceAmountsForPlan(plan);

  if (!hasSpecifiedOwnedAmounts(plan)) {
    const options = singleResourceOrder.map((resource) =>
      singleResourceRequirement(plan, resource, gap)
    );
    const best = [...options].sort(
      (a, b) =>
        Number(b.closesGap) - Number(a.closesGap) ||
        b.addedTokens - a.addedTokens
    )[0];

    return {
      mode: 'single',
      options,
      mix: [],
      setAmounts,
      addedTokens: best?.addedTokens ?? 0,
      closesGap: options.some((option) => option.closesGap),
      remainingTokens: Math.min(
        ...options.map((option) => option.remainingTokens)
      )
    };
  }

  let remainingTokens = gap;
  let addedTokens = 0;
  const mix: ConversionOption[] = [];
  const mixAmounts = { ...setAmounts };

  for (const resource of ownedMixOrder) {
    if (remainingTokens <= 0) {
      break;
    }

    if (ownedResourceAmount(plan, resource) === null) {
      continue;
    }

    const option = ownedResourceContribution(plan, resource, remainingTokens);
    if (option === null) {
      continue;
    }

    mix.push(option);
    mixAmounts[resource] = option.amount;
    addedTokens += option.addedTokens;
    remainingTokens = Math.max(0, remainingTokens - option.addedTokens);
  }

  // Resources with unspecified owned amounts stay available as single-resource
  // fallbacks for whatever the specified stockpiles cannot cover.
  const fallbackOptions =
    remainingTokens > 0
      ? singleResourceOrder
          .filter((resource) => ownedResourceAmount(plan, resource) === null)
          .map((resource) =>
            singleResourceRequirement(plan, resource, remainingTokens)
          )
          .filter((option) => option.addedTokens > 0)
      : [];

  return {
    mode: 'ownedMix',
    options: fallbackOptions,
    mix,
    setAmounts: mixAmounts,
    addedTokens,
    closesGap: remainingTokens === 0,
    remainingTokens
  };
}

function buildPlayMoreCandidate(
  plan: PlanInputs,
  changes: Partial<PlanInputs>,
  kind: PlayMoreRecommendation['kind'],
  baseGrossTokens: number,
  targetCost: number,
  now?: Date,
  startingTokens = 0
): PlayMoreCandidate {
  const candidatePlan = { ...plan, ...changes };
  // Earnings only: scheduling every candidate's purchases is the expensive part
  // and is only needed for the candidate that gets recommended.
  const earnings = projectEarnings(
    toGoalProjectionInput(candidatePlan, now, startingTokens)
  );

  return {
    kind,
    changes,
    addedTokens: Math.max(0, earnings.grossTokens - baseGrossTokens),
    closesGap: earnings.grossTokens >= targetCost,
    lastGoalDateIso: null,
    targetDailyBattles: changes.dailyBattles,
    targetBattleStyle: changes.battleStyle,
    targetDaysPerWeek: changes.daysPerWeek,
    targetTotalDays: changes.totalDays
  };
}

function withLastGoalDate(
  candidate: PlayMoreCandidate,
  plan: PlanInputs,
  now?: Date,
  startingTokens = 0
): PlayMoreRecommendation {
  const { changes, ...recommendation } = candidate;
  const projection = projectHolidayConvoy(
    toGoalProjectionInput({ ...plan, ...changes }, now, startingTokens)
  );

  return {
    ...recommendation,
    lastGoalDateIso: lastGoalDate(projection.purchaseSchedule.purchases)
  };
}

function toGoalProjectionInput(
  plan: PlanInputs,
  now?: Date,
  startingTokens = 0
) {
  return {
    ...toProjectionInput(plan, startingTokens),
    now
  };
}

function lastGoalDate(purchases: ScheduledPurchase[]): string | null {
  if (
    purchases.length === 0 ||
    purchases.some(
      (purchase) => !purchase.affordable || purchase.dateIso === null
    )
  ) {
    return null;
  }

  return purchases.at(-1)?.dateIso ?? null;
}

function singleResourceRequirement(
  plan: PlanInputs,
  resource: ResourceKind,
  gap: number
): ConversionOption {
  const conversion: ResourceConversion =
    holidayConvoyEvent.resourceConversions[resource];
  const currentAmount = resourceAmount(plan, resource);
  const currentTokens = calculateResourceTokens(currentAmount, conversion);
  const targetAmount = Math.max(
    currentAmount,
    resourceAmountForTokens(currentTokens + gap, conversion)
  );
  const addedTokens =
    calculateResourceTokens(targetAmount, conversion) - currentTokens;

  return {
    resource,
    amount: targetAmount,
    additionalAmount: Math.max(0, targetAmount - currentAmount),
    addedTokens,
    closesGap: addedTokens >= gap,
    remainingTokens: Math.max(0, gap - addedTokens)
  };
}

function ownedResourceContribution(
  plan: PlanInputs,
  resource: ResourceKind,
  neededTokens: number
): ConversionOption | null {
  const conversion: ResourceConversion =
    holidayConvoyEvent.resourceConversions[resource];
  const currentAmount = resourceAmount(plan, resource);
  const currentTokens = calculateResourceTokens(currentAmount, conversion);
  const ownedAmount = ownedResourceAmount(plan, resource);
  if (ownedAmount === null) {
    return null;
  }

  const maximumAmount = snapResourceConversionAmount(ownedAmount, conversion);

  if (maximumAmount <= currentAmount) {
    return null;
  }

  const maximumTokens = calculateResourceTokens(maximumAmount, conversion);
  const maximumAddedTokens = maximumTokens - currentTokens;
  if (maximumAddedTokens <= 0) {
    return null;
  }

  const targetAmount = Math.min(
    maximumAmount,
    Math.max(
      currentAmount,
      resourceAmountForTokens(currentTokens + neededTokens, conversion)
    )
  );
  const addedTokens =
    calculateResourceTokens(targetAmount, conversion) - currentTokens;

  return {
    resource,
    amount: targetAmount,
    additionalAmount: Math.max(0, targetAmount - currentAmount),
    addedTokens,
    closesGap: addedTokens >= neededTokens,
    remainingTokens: Math.max(0, neededTokens - addedTokens)
  };
}

function resourceAmountForTokens(
  tokens: number,
  conversion: ResourceConversion
): number {
  if (tokens <= 0) {
    return 0;
  }

  const blockTokens = calculateResourceTokens(
    conversion.minimumResourceAmount,
    conversion
  );
  if (blockTokens <= 0) {
    return 0;
  }

  return snapResourceConversionAmount(
    Math.ceil(tokens / blockTokens) * conversion.minimumResourceAmount,
    conversion
  );
}

// True once the user has told us any owned amount, including an explicit 0.
// A specified 0 is a real constraint ("I own none of this"), so it must still
// switch us out of the unconstrained single-resource mode.
function hasSpecifiedOwnedAmounts(plan: PlanInputs): boolean {
  return (
    plan.ownedCoal !== null ||
    plan.ownedSteel !== null ||
    plan.ownedResearchPoints !== null
  );
}

function resourceAmountsForPlan(plan: PlanInputs): ResourceAmounts {
  return {
    coal: plan.coal,
    steel: plan.steel,
    researchPoints: plan.researchPoints
  };
}

function resourceAmount(plan: PlanInputs, resource: ResourceKind): number {
  switch (resource) {
    case 'coal':
      return plan.coal;
    case 'steel':
      return plan.steel;
    case 'researchPoints':
      return plan.researchPoints;
  }
}

function ownedResourceAmount(
  plan: PlanInputs,
  resource: ResourceKind
): number | null {
  switch (resource) {
    case 'coal':
      return plan.ownedCoal;
    case 'steel':
      return plan.ownedSteel;
    case 'researchPoints':
      return plan.ownedResearchPoints;
  }
}
