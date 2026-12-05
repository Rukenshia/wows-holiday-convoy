import {
  isDoubloonPackUpdate,
  migrateLegacyDoubloonPackCount,
  plannedDoubloonPackUpdates,
  type DoubloonPackChoices
} from '$lib/calculator/doubloon-packs';
import { earningDays, holidayConvoyEvent } from '$lib/calculator/event';
import {
  clampWholeNumber,
  getDefaultAvailableDays,
  type ProjectionInput
} from '$lib/calculator/tokens';
import { shipShopOffers } from '$lib/shop/generated-ship-offers';

export type PaceMode = 'perWeek' | 'total';
export type BattleStyle = 'casual' | 'steady' | 'max';

export const battleStylePresets = [
  { id: 'casual', label: '1', note: 'battle/day', battles: 1 },
  { id: 'steady', label: '3', note: 'battles/day', battles: 3 },
  { id: 'max', label: '5+', note: 'battles/day', battles: 5 }
] satisfies {
  id: BattleStyle;
  label: string;
  note: string;
  battles: number;
}[];

export interface PlanInputs {
  dailyBattles: number;
  battleStyle: BattleStyle;
  paceMode: PaceMode;
  daysPerWeek: number;
  totalDays: number;
  coal: number;
  steel: number;
  researchPoints: number;
  /** null means the user has not told us how much they own. */
  ownedCoal: number | null;
  ownedSteel: number | null;
  ownedResearchPoints: number | null;
  /** Per-update doubloon pack choice; updates not listed are skipped. */
  doubloonPackChoices: DoubloonPackChoices;
  selectedShipIds: number[];
}

export interface Plan extends PlanInputs {
  id: string;
  name: string;
  colorIndex: number;
}

export interface StoredPlansV1 {
  version: 1;
  activeId: string;
  plans: Plan[];
}

const STORAGE_VERSION = 1;

export const PLANS_STORAGE_KEY = 'wows-holiday-convoy:plans';
export const MAX_PLANS = 6;
export const MAX_PLAN_NAME_LENGTH = 24;
export const planPalette = [
  '#22d3ee',
  '#fb923c',
  '#a78bfa',
  '#34d399',
  '#f472b6',
  '#fbbf24'
];

export function planColor(plan: Pick<Plan, 'colorIndex'>): string {
  return planPalette[plan.colorIndex % planPalette.length];
}

/** Battles per day as shown to the player; 5 is the top tier and reads "5+". */
export function battlesLabel(dailyBattles: number): string {
  return dailyBattles >= 5 ? '5+' : `${dailyBattles}`;
}

export function defaultPlanInputs(now?: Date): PlanInputs {
  return {
    dailyBattles: 5,
    battleStyle: 'max',
    paceMode: 'perWeek',
    daysPerWeek: 5,
    totalDays: getDefaultAvailableDays(now),
    coal: 0,
    steel: 0,
    researchPoints: 0,
    ownedCoal: null,
    ownedSteel: null,
    ownedResearchPoints: null,
    doubloonPackChoices: {},
    selectedShipIds: []
  };
}

export function createPlan(
  name: string,
  colorIndex: number,
  inputs: PlanInputs = defaultPlanInputs()
): Plan {
  return { id: createPlanId(), name, colorIndex, ...inputs };
}

export function nextColorIndex(plans: Plan[]): number {
  const used = new Set(plans.map((plan) => plan.colorIndex));
  for (let index = 0; index < planPalette.length; index += 1) {
    if (!used.has(index)) {
      return index;
    }
  }

  return plans.length % planPalette.length;
}

export function toProjectionInput(
  plan: PlanInputs,
  startingTokens = 0
): ProjectionInput {
  return {
    startingTokens,
    battlesPerDay: plan.dailyBattles,
    paceMode: plan.paceMode,
    daysPerWeek: plan.daysPerWeek,
    totalDays: plan.totalDays,
    coal: plan.coal,
    steel: plan.steel,
    researchPoints: plan.researchPoints,
    doubloonPackUpdates: plannedDoubloonPackUpdates(plan.doubloonPackChoices),
    selectedShipIds: plan.selectedShipIds
  };
}

export function serializePlans(plans: Plan[], activeId: string): string {
  const payload: StoredPlansV1 = {
    version: STORAGE_VERSION,
    activeId,
    plans
  };
  return JSON.stringify(payload);
}

export function parseStoredPlans(
  raw: string | null
): { plans: Plan[]; activeId: string } | null {
  if (raw === null) {
    return null;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return null;
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    (payload as { version?: unknown }).version !== STORAGE_VERSION ||
    !Array.isArray((payload as { plans?: unknown }).plans)
  ) {
    return null;
  }

  const stored = payload as {
    activeId?: unknown;
    plans: unknown[];
  };
  const plans: Plan[] = [];
  for (const candidate of stored.plans) {
    const plan = sanitizePlan(candidate);
    if (plan === null) {
      return null;
    }
    plans.push(plan);
  }

  if (plans.length === 0) {
    return null;
  }

  const activeId = plans.some((plan) => plan.id === stored.activeId)
    ? (stored.activeId as string)
    : plans[0].id;

  return { plans, activeId };
}

export function sanitizePlan(value: unknown, now?: Date): Plan | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  if (
    typeof raw.id !== 'string' ||
    raw.id === '' ||
    typeof raw.name !== 'string' ||
    raw.name === ''
  ) {
    return null;
  }

  return {
    id: raw.id,
    name: raw.name.slice(0, MAX_PLAN_NAME_LENGTH),
    colorIndex: clampNumber(raw.colorIndex, 0, Number.MAX_SAFE_INTEGER, 0),
    dailyBattles: clampNumber(raw.dailyBattles, 0, 99, 5),
    battleStyle: isBattleStyle(raw.battleStyle) ? raw.battleStyle : 'max',
    paceMode: isPaceMode(raw.paceMode) ? raw.paceMode : 'perWeek',
    daysPerWeek: clampNumber(raw.daysPerWeek, 1, 7, 5),
    totalDays: clampNumber(raw.totalDays, 0, earningDays, earningDays),
    coal: clampNumber(raw.coal, 0, Number.MAX_SAFE_INTEGER, 0),
    steel: clampNumber(raw.steel, 0, Number.MAX_SAFE_INTEGER, 0),
    researchPoints: clampNumber(
      raw.researchPoints,
      0,
      Number.MAX_SAFE_INTEGER,
      0
    ),
    ownedCoal: sanitizeOwnedAmount(raw.ownedCoal),
    ownedSteel: sanitizeOwnedAmount(raw.ownedSteel),
    ownedResearchPoints: sanitizeOwnedAmount(raw.ownedResearchPoints),
    doubloonPackChoices: sanitizeDoubloonPackChoices(raw, now),
    selectedShipIds: sanitizeSelectedShipIds(raw.selectedShipIds)
  };
}

export function sanitizeSelectedShipIds(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const offerIds = new Set(shipShopOffers.map((offer) => offer.id));
  const selected = new Set<number>();
  for (const candidate of value) {
    if (
      typeof candidate === 'number' &&
      Number.isInteger(candidate) &&
      offerIds.has(candidate)
    ) {
      selected.add(candidate);
    }
  }

  return [...selected];
}

function sanitizeDoubloonPackChoices(
  raw: Record<string, unknown>,
  now?: Date
): DoubloonPackChoices {
  const value = raw.doubloonPackChoices;
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const choices: DoubloonPackChoices = {};
    for (const [update, choice] of Object.entries(value)) {
      if (
        isDoubloonPackUpdate(update) &&
        (choice === 'planned' || choice === 'bought')
      ) {
        choices[update] = choice;
      }
    }
    return choices;
  }

  // Plans saved before per-pack choices: { includeDoubloonPacks, doubloonPacks }.
  if (raw.includeDoubloonPacks === false) {
    return {};
  }

  return migrateLegacyDoubloonPackCount(
    clampNumber(
      raw.doubloonPacks,
      0,
      holidayConvoyEvent.doubloonPacks.length,
      0
    ),
    now
  );
}

function sanitizeOwnedAmount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }

  return clampWholeNumber(value, 0, Number.MAX_SAFE_INTEGER);
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }

  return clampWholeNumber(value, min, max);
}

function isPaceMode(value: unknown): value is PaceMode {
  return value === 'perWeek' || value === 'total';
}

function isBattleStyle(value: unknown): value is BattleStyle {
  return value === 'casual' || value === 'steady' || value === 'max';
}

export function createPlanId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
