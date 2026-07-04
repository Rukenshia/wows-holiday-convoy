import { describe, expect, it } from 'vitest';
import { earningDays } from '$lib/calculator/event';
import {
  createPlan,
  defaultPlanInputs,
  defaultTokenGoal,
  nextColorIndex,
  parseStoredPlans,
  planColor,
  planPalette,
  sanitizePlan,
  sanitizeSelectedShipIds,
  sanitizeTokenGoal,
  serializePlans,
  toProjectionInput,
  type Plan
} from './model';

const beforeEvent = new Date('2026-06-20T12:00:00Z');

function makePlan(overrides: Partial<Plan> = {}): Plan {
  return {
    ...createPlan('Plan 1', 0, defaultPlanInputs(beforeEvent)),
    ...overrides
  };
}

describe('plan defaults', () => {
  it('mirrors the calculator defaults', () => {
    expect(defaultPlanInputs(beforeEvent)).toEqual({
      dailyBattles: 5,
      battleStyle: 'max',
      paceMode: 'perWeek',
      daysPerWeek: 5,
      totalDays: earningDays,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      includeDoubloonPacks: false,
      doubloonPacks: 0,
      selectedShipIds: []
    });
  });

  it('creates plans with unique ids', () => {
    const first = createPlan('A', 0, defaultPlanInputs(beforeEvent));
    const second = createPlan('B', 1, defaultPlanInputs(beforeEvent));

    expect(first.id).not.toBe(second.id);
    expect(first.name).toBe('A');
    expect(second.colorIndex).toBe(1);
  });
});

describe('plan colors', () => {
  it('cycles the palette by color index', () => {
    expect(planColor({ colorIndex: 0 })).toBe(planPalette[0]);
    expect(planColor({ colorIndex: planPalette.length })).toBe(planPalette[0]);
  });

  it('picks the lowest unused color index', () => {
    const plans = [makePlan({ colorIndex: 0 }), makePlan({ colorIndex: 2 })];
    expect(nextColorIndex(plans)).toBe(1);
    expect(nextColorIndex([])).toBe(0);
  });
});

describe('projection input mapping', () => {
  it('maps plan fields and gates optional features', () => {
    const plan = makePlan({
      dailyBattles: 3,
      includeDoubloonPacks: false,
      doubloonPacks: 3,
      selectedShipIds: [3248404240]
    });

    const input = toProjectionInput(plan);
    expect(input.battlesPerDay).toBe(3);
    expect(input.targetTokens).toBeUndefined();
    expect(input.doubloonPacks).toBe(0);
    expect(input.selectedShipIds).toEqual([3248404240]);
  });

  it('passes goal and packs through when enabled', () => {
    const plan = makePlan({
      includeDoubloonPacks: true,
      doubloonPacks: 2
    });

    const input = toProjectionInput(plan, {
      enabled: true,
      targetTokens: 20000
    });
    expect(input.targetTokens).toBe(20000);
    expect(input.doubloonPacks).toBe(2);
  });
});

describe('plan storage', () => {
  it('round-trips plans and the active id', () => {
    const plans = [makePlan(), makePlan({ name: 'Aggressive', colorIndex: 1 })];
    const goal = { enabled: true, targetTokens: 72000 };
    const raw = serializePlans(plans, plans[1].id, goal);

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans).toEqual(plans);
    expect(parsed?.activeId).toBe(plans[1].id);
    expect(parsed?.goal).toEqual(goal);
  });

  it('rejects missing, corrupt, and unversioned payloads', () => {
    expect(parseStoredPlans(null)).toBeNull();
    expect(parseStoredPlans('not json')).toBeNull();
    expect(parseStoredPlans('{"version":4,"plans":[]}')).toBeNull();
    expect(
      parseStoredPlans('{"version":1,"activeId":"x","plans":[]}')
    ).toBeNull();
    expect(
      parseStoredPlans('{"version":1,"activeId":"x","plans":[{"id":1}]}')
    ).toBeNull();
  });

  it('falls back to the first plan when the active id is unknown', () => {
    const plans = [makePlan(), makePlan({ name: 'Other' })];
    const parsed = parseStoredPlans(
      serializePlans(plans, 'missing-id', defaultTokenGoal())
    );

    expect(parsed?.activeId).toBe(plans[0].id);
  });

  it('migrates old plan-specific goals to one global goal', () => {
    const plans = [
      { ...makePlan(), includeGoal: false, targetTokens: 54000 },
      {
        ...makePlan({ id: 'active', name: 'Active' }),
        includeGoal: true,
        targetTokens: 88000
      }
    ];
    const raw = JSON.stringify({ version: 1, activeId: 'active', plans });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0]).not.toHaveProperty('includeGoal');
    expect(parsed?.goal).toEqual({ enabled: true, targetTokens: 88000 });
  });

  it('migrates v2 plans with no selected ships', () => {
    const plan = makePlan();
    const oldPlan = { ...plan } as Record<string, unknown>;
    delete oldPlan.selectedShipIds;
    const raw = JSON.stringify({
      version: 2,
      activeId: plan.id,
      goal: defaultTokenGoal(),
      plans: [oldPlan]
    });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0].selectedShipIds).toEqual([]);
  });

  it('sanitizes out-of-range and malformed plan fields', () => {
    const sanitized = sanitizePlan({
      ...makePlan(),
      dailyBattles: 500,
      daysPerWeek: 99,
      totalDays: -4,
      doubloonPacks: 42,
      coal: -100,
      paceMode: 'weird',
      battleStyle: 'nope',
      colorIndex: -3,
      selectedShipIds: [3248404240, 3248404240, 123]
    });

    expect(sanitized).not.toBeNull();
    expect(sanitized?.dailyBattles).toBe(99);
    expect(sanitized?.daysPerWeek).toBe(7);
    expect(sanitized?.totalDays).toBe(0);
    expect(sanitized?.doubloonPacks).toBe(7);
    expect(sanitized?.coal).toBe(0);
    expect(sanitized?.paceMode).toBe('perWeek');
    expect(sanitized?.battleStyle).toBe('max');
    expect(sanitized?.colorIndex).toBe(0);
    expect(sanitized?.selectedShipIds).toEqual([3248404240]);
  });

  it('sanitizes stale selected ship ids', () => {
    expect(
      sanitizeSelectedShipIds([3248404240, 123, '3248404240', 3256759600])
    ).toEqual([3248404240, 3256759600]);
  });

  it('rejects plans without a usable id or name', () => {
    expect(sanitizePlan({ ...makePlan(), id: '' })).toBeNull();
    expect(sanitizePlan({ ...makePlan(), name: 7 })).toBeNull();
    expect(sanitizePlan('nope')).toBeNull();
  });

  it('sanitizes global goal fields', () => {
    expect(
      sanitizeTokenGoal({ enabled: 1, targetTokens: Number.POSITIVE_INFINITY })
    ).toEqual({ enabled: true, targetTokens: 54000 });
    expect(sanitizeTokenGoal({ enabled: false, targetTokens: 12345 })).toEqual({
      enabled: false,
      targetTokens: 12345
    });
    expect(sanitizeTokenGoal(null)).toEqual(defaultTokenGoal());
  });
});
