import {
  holidayConvoyEvent,
  type ResourceConversion,
  type ResourceKind
} from './event';
import {
  calculateResourceTokens,
  calculateShipPurchaseCost,
  clampWholeNumber,
  getDefaultAvailableDays,
  projectHolidayConvoy,
  type ProjectionResult,
  type ScheduledPurchase
} from './tokens';
import {
  battleStylePresets,
  toProjectionInput,
  type BattleStyle,
  type PlanInputs
} from '$lib/plans/model';
import { shipShopOffers } from '$lib/shop/generated-ship-offers';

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

export interface TrimItem {
  kind: 'ship' | 'doubloonPack';
  key: string;
  name: string;
  tokenCost: number;
  shipId?: number;
}

export interface TrimRecommendation {
  droppedItems: TrimItem[];
  droppedShipIds: number[];
  doubloonPacks: number;
  tokensSaved: number;
  closesGap: boolean;
  remainingTokens: number;
}

export interface GapRecommendations {
  goalCost: number;
  gap: number;
  projection: ProjectionResult;
  playMore: PlayMoreRecommendation | null;
  conversion: ConversionRecommendation | null;
  trim: TrimRecommendation | null;
}

const singleResourceOrder: ResourceKind[] = ['coal', 'steel', 'researchPoints'];
const ownedMixOrder: ResourceKind[] = ['coal', 'researchPoints', 'steel'];

export function goalCost(plan: PlanInputs): number {
  const packCount = clampWholeNumber(
    plan.doubloonPacks,
    0,
    holidayConvoyEvent.doubloonPacks.length
  );

  return (
    calculateShipPurchaseCost(plan.selectedShipIds) +
    packCount * holidayConvoyEvent.doubloonPackTokenCost
  );
}

export function goalGap(plan: PlanInputs, now?: Date): number {
  const projection = projectHolidayConvoy(toGoalProjectionInput(plan, now));
  return Math.max(0, goalCost(plan) - projection.grossTokens);
}

export function buildGapRecommendations(
  plan: PlanInputs,
  now?: Date
): GapRecommendations {
  const projection = projectHolidayConvoy(toGoalProjectionInput(plan, now));
  const cost = goalCost(plan);
  const gap = Math.max(0, cost - projection.grossTokens);

  return {
    goalCost: cost,
    gap,
    projection,
    playMore: recommendPlayMore(plan, gap, now),
    conversion: recommendConversion(plan, gap),
    trim: recommendTrim(plan, gap, now)
  };
}

export function recommendPlayMore(
  plan: PlanInputs,
  gap: number,
  now?: Date
): PlayMoreRecommendation | null {
  if (gap <= 0) {
    return null;
  }

  const baseProjection = projectHolidayConvoy(toGoalProjectionInput(plan, now));
  const targetCost = baseProjection.grossTokens + gap;
  const candidates: PlayMoreRecommendation[] = [];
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
        baseProjection,
        targetCost,
        now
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
          baseProjection,
          targetCost,
          now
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
          baseProjection,
          targetCost,
          now
        )
      );
    }
  }

  const useful = candidates.filter((candidate) => candidate.addedTokens > 0);
  const sufficient = useful
    .filter((candidate) => candidate.closesGap)
    .sort((a, b) => a.addedTokens - b.addedTokens)[0];

  if (sufficient !== undefined) {
    return sufficient;
  }

  return useful.sort((a, b) => b.addedTokens - a.addedTokens)[0] ?? null;
}

export function recommendConversion(
  plan: PlanInputs,
  gap: number
): ConversionRecommendation | null {
  if (gap <= 0) {
    return null;
  }

  const setAmounts = resourceAmountsForPlan(plan);

  if (!hasOwnedResources(plan)) {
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

    const option = ownedResourceContribution(plan, resource, remainingTokens);
    if (option === null) {
      continue;
    }

    mix.push(option);
    mixAmounts[resource] = option.amount;
    addedTokens += option.addedTokens;
    remainingTokens = Math.max(0, remainingTokens - option.addedTokens);
  }

  return {
    mode: 'ownedMix',
    options: [],
    mix,
    setAmounts: mixAmounts,
    addedTokens,
    closesGap: remainingTokens === 0,
    remainingTokens
  };
}

export function recommendTrim(
  plan: PlanInputs,
  gap: number,
  now?: Date
): TrimRecommendation | null {
  if (gap <= 0) {
    return null;
  }

  const projection = projectHolidayConvoy(toGoalProjectionInput(plan, now));
  const items = trimCandidates(plan);
  let remainingCost = goalCost(plan);
  const droppedItems: TrimItem[] = [];

  for (const item of items) {
    if (remainingCost <= projection.grossTokens) {
      break;
    }

    droppedItems.push(item);
    remainingCost -= item.tokenCost;
  }

  if (droppedItems.length === 0) {
    return null;
  }

  const droppedShipIds = droppedItems.flatMap((item) =>
    item.shipId === undefined ? [] : [item.shipId]
  );
  const doubloonPacks = droppedItems.filter(
    (item) => item.kind === 'doubloonPack'
  ).length;
  const tokensSaved = droppedItems.reduce(
    (total, item) => total + item.tokenCost,
    0
  );
  const remainingTokens = Math.max(0, remainingCost - projection.grossTokens);

  return {
    droppedItems,
    droppedShipIds,
    doubloonPacks,
    tokensSaved,
    closesGap: remainingTokens === 0,
    remainingTokens
  };
}

function buildPlayMoreCandidate(
  plan: PlanInputs,
  changes: Partial<PlanInputs>,
  kind: PlayMoreRecommendation['kind'],
  baseProjection: ProjectionResult,
  targetCost: number,
  now?: Date
): PlayMoreRecommendation {
  const candidatePlan = { ...plan, ...changes };
  const projection = projectHolidayConvoy(
    toGoalProjectionInput(candidatePlan, now)
  );

  return {
    kind,
    addedTokens: Math.max(
      0,
      projection.grossTokens - baseProjection.grossTokens
    ),
    closesGap: projection.grossTokens >= targetCost,
    lastGoalDateIso: lastGoalDate(projection.purchaseSchedule.purchases),
    targetDailyBattles: changes.dailyBattles,
    targetBattleStyle: changes.battleStyle,
    targetDaysPerWeek: changes.daysPerWeek,
    targetTotalDays: changes.totalDays
  };
}

function toGoalProjectionInput(plan: PlanInputs, now?: Date) {
  return {
    ...toProjectionInput({
      ...plan,
      includeDoubloonPacks: plan.doubloonPacks > 0 || plan.includeDoubloonPacks
    }),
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
  const maximumAmount = Math.min(
    ownedAmount,
    conversion.maximumResourceAmount ?? Number.MAX_SAFE_INTEGER
  );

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

  const bundles = Math.ceil(tokens / conversion.tokens);
  const amount = Math.max(
    conversion.minimumResourceAmount,
    bundles * conversion.resourceAmount
  );

  return Math.min(
    amount,
    conversion.maximumResourceAmount ?? Number.MAX_SAFE_INTEGER
  );
}

function hasOwnedResources(plan: PlanInputs): boolean {
  return (
    plan.ownedCoal > 0 || plan.ownedSteel > 0 || plan.ownedResearchPoints > 0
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

function ownedResourceAmount(plan: PlanInputs, resource: ResourceKind): number {
  switch (resource) {
    case 'coal':
      return plan.ownedCoal;
    case 'steel':
      return plan.ownedSteel;
    case 'researchPoints':
      return plan.ownedResearchPoints;
  }
}

function trimCandidates(plan: PlanInputs): TrimItem[] {
  const selectedShipIds = new Set(plan.selectedShipIds);
  const shipItems = shipShopOffers
    .filter((offer) => selectedShipIds.has(offer.id))
    .map(
      (offer): TrimItem => ({
        kind: 'ship',
        key: `ship-${offer.id}`,
        name: offer.name,
        tokenCost: offer.tokenCost,
        shipId: offer.id
      })
    );
  const packCount = clampWholeNumber(
    plan.doubloonPacks,
    0,
    holidayConvoyEvent.doubloonPacks.length
  );
  const packItems = Array.from(
    { length: packCount },
    (_, index): TrimItem => ({
      kind: 'doubloonPack',
      key: `pack-${index}`,
      name: `Doubloon pack ${index + 1}`,
      tokenCost: holidayConvoyEvent.doubloonPackTokenCost
    })
  );

  return [...shipItems, ...packItems].sort((a, b) => b.tokenCost - a.tokenCost);
}
