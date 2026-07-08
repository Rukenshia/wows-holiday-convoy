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
  includeDoubloonPacks: boolean;
  doubloonPacks: number;
  selectedShipIds: number[];
}

export interface Plan extends PlanInputs {
  id: string;
  name: string;
  colorIndex: number;
}

export interface StoredPlansV5 {
  version: 5;
  activeId: string;
  plans: Plan[];
}

// Plans stored before this version used 0 as the prefilled "unspecified" owned
// amount; from v5 an owned 0 is a real value meaning "I own none of this".
const CURRENT_STORAGE_VERSION = 5;
const LEGACY_ZERO_OWNED_VERSIONS = [1, 2, 3, 4];

export const PLANS_STORAGE_KEY = 'wows-holiday-convoy:plans';
export const MAX_PLANS = 6;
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
    includeDoubloonPacks: false,
    doubloonPacks: 0,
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

export function toProjectionInput(plan: PlanInputs): ProjectionInput {
  return {
    battlesPerDay: plan.dailyBattles,
    paceMode: plan.paceMode,
    daysPerWeek: plan.daysPerWeek,
    totalDays: plan.totalDays,
    coal: plan.coal,
    steel: plan.steel,
    researchPoints: plan.researchPoints,
    doubloonPacks: plan.includeDoubloonPacks ? plan.doubloonPacks : 0,
    selectedShipIds: plan.selectedShipIds
  };
}

export function serializePlans(plans: Plan[], activeId: string): string {
  const payload: StoredPlansV5 = {
    version: CURRENT_STORAGE_VERSION,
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
    ![1, 2, 3, 4, 5].includes(
      (payload as { version?: unknown }).version as number
    ) ||
    !Array.isArray((payload as { plans?: unknown }).plans)
  ) {
    return null;
  }

  const stored = payload as {
    activeId?: unknown;
    plans: unknown[];
    version: 1 | 2 | 3 | 4 | 5;
  };
  const legacyZeroAsUnspecified = LEGACY_ZERO_OWNED_VERSIONS.includes(
    stored.version
  );
  const plans: Plan[] = [];
  for (const candidate of stored.plans) {
    const plan = sanitizePlan(candidate, legacyZeroAsUnspecified);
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

export function sanitizePlan(
  value: unknown,
  legacyZeroAsUnspecified = false
): Plan | null {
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
    name: raw.name,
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
    ownedCoal: sanitizeOwnedAmount(raw.ownedCoal, legacyZeroAsUnspecified),
    ownedSteel: sanitizeOwnedAmount(raw.ownedSteel, legacyZeroAsUnspecified),
    ownedResearchPoints: sanitizeOwnedAmount(
      raw.ownedResearchPoints,
      legacyZeroAsUnspecified
    ),
    includeDoubloonPacks: Boolean(raw.includeDoubloonPacks),
    doubloonPacks: clampNumber(
      raw.doubloonPacks,
      0,
      holidayConvoyEvent.doubloonPacks.length,
      0
    ),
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

// An explicit 0 means "I own none of this". Older plans (see
// LEGACY_ZERO_OWNED_VERSIONS) stored 0 as the prefilled default though, which
// is indistinguishable from "not specified", so we drop those to null.
function sanitizeOwnedAmount(
  value: unknown,
  legacyZeroAsUnspecified: boolean
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }

  if (value === 0 && legacyZeroAsUnspecified) {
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
