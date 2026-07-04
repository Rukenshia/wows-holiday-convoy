import { earningDays, holidayConvoyEvent } from '$lib/calculator/event';
import {
  clampWholeNumber,
  getDefaultAvailableDays,
  type ProjectionInput
} from '$lib/calculator/tokens';

export type PaceMode = 'perWeek' | 'total';
export type BattleStyle = 'casual' | 'steady' | 'max';

export interface PlanInputs {
  dailyBattles: number;
  battleStyle: BattleStyle;
  paceMode: PaceMode;
  daysPerWeek: number;
  totalDays: number;
  includeGoal: boolean;
  targetTokens: number;
  coal: number;
  steel: number;
  researchPoints: number;
  includeDoubloonPacks: boolean;
  doubloonPacks: number;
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
    includeGoal: false,
    targetTokens: 54000,
    coal: 0,
    steel: 0,
    researchPoints: 0,
    includeDoubloonPacks: false,
    doubloonPacks: 0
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
    targetTokens: plan.includeGoal ? plan.targetTokens : undefined
  };
}

export function serializePlans(plans: Plan[], activeId: string): string {
  const payload: StoredPlansV1 = { version: 1, activeId, plans };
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
    (payload as { version?: unknown }).version !== 1 ||
    !Array.isArray((payload as { plans?: unknown }).plans)
  ) {
    return null;
  }

  const stored = payload as { activeId?: unknown; plans: unknown[] };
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

export function sanitizePlan(value: unknown): Plan | null {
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
    includeGoal: Boolean(raw.includeGoal),
    targetTokens: clampNumber(
      raw.targetTokens,
      0,
      Number.MAX_SAFE_INTEGER,
      54000
    ),
    coal: clampNumber(raw.coal, 0, Number.MAX_SAFE_INTEGER, 0),
    steel: clampNumber(raw.steel, 0, Number.MAX_SAFE_INTEGER, 0),
    researchPoints: clampNumber(
      raw.researchPoints,
      0,
      Number.MAX_SAFE_INTEGER,
      0
    ),
    includeDoubloonPacks: Boolean(raw.includeDoubloonPacks),
    doubloonPacks: clampNumber(
      raw.doubloonPacks,
      0,
      holidayConvoyEvent.doubloonPacks.length,
      0
    )
  };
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
