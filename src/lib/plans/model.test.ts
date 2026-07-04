import { describe, expect, it } from 'vitest';
import { earningDays } from '$lib/calculator/event';
import {
  createPlan,
  defaultPlanInputs,
  nextColorIndex,
  parseStoredPlans,
  planColor,
  planPalette,
  sanitizePlan,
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
      includeGoal: false,
      targetTokens: 54000,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      includeDoubloonPacks: false,
      doubloonPacks: 0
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
      includeGoal: false,
      targetTokens: 54000,
      includeDoubloonPacks: false,
      doubloonPacks: 3
    });

    const input = toProjectionInput(plan);
    expect(input.battlesPerDay).toBe(3);
    expect(input.targetTokens).toBeUndefined();
    expect(input.doubloonPacks).toBe(0);
  });

  it('passes goal and packs through when enabled', () => {
    const plan = makePlan({
      includeGoal: true,
      targetTokens: 20000,
      includeDoubloonPacks: true,
      doubloonPacks: 2
    });

    const input = toProjectionInput(plan);
    expect(input.targetTokens).toBe(20000);
    expect(input.doubloonPacks).toBe(2);
  });
});

describe('plan storage', () => {
  it('round-trips plans and the active id', () => {
    const plans = [makePlan(), makePlan({ name: 'Aggressive', colorIndex: 1 })];
    const raw = serializePlans(plans, plans[1].id);

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans).toEqual(plans);
    expect(parsed?.activeId).toBe(plans[1].id);
  });

  it('rejects missing, corrupt, and unversioned payloads', () => {
    expect(parseStoredPlans(null)).toBeNull();
    expect(parseStoredPlans('not json')).toBeNull();
    expect(parseStoredPlans('{"version":2,"plans":[]}')).toBeNull();
    expect(
      parseStoredPlans('{"version":1,"activeId":"x","plans":[]}')
    ).toBeNull();
    expect(
      parseStoredPlans('{"version":1,"activeId":"x","plans":[{"id":1}]}')
    ).toBeNull();
  });

  it('falls back to the first plan when the active id is unknown', () => {
    const plans = [makePlan(), makePlan({ name: 'Other' })];
    const parsed = parseStoredPlans(serializePlans(plans, 'missing-id'));

    expect(parsed?.activeId).toBe(plans[0].id);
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
      includeGoal: 1,
      colorIndex: -3
    });

    expect(sanitized).not.toBeNull();
    expect(sanitized?.dailyBattles).toBe(99);
    expect(sanitized?.daysPerWeek).toBe(7);
    expect(sanitized?.totalDays).toBe(0);
    expect(sanitized?.doubloonPacks).toBe(7);
    expect(sanitized?.coal).toBe(0);
    expect(sanitized?.paceMode).toBe('perWeek');
    expect(sanitized?.battleStyle).toBe('max');
    expect(sanitized?.includeGoal).toBe(true);
    expect(sanitized?.colorIndex).toBe(0);
  });

  it('rejects plans without a usable id or name', () => {
    expect(sanitizePlan({ ...makePlan(), id: '' })).toBeNull();
    expect(sanitizePlan({ ...makePlan(), name: 7 })).toBeNull();
    expect(sanitizePlan('nope')).toBeNull();
  });
});
