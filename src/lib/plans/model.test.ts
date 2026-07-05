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
  sanitizeSelectedShipIds,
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
      ownedCoal: 0,
      ownedSteel: 0,
      ownedResearchPoints: 0,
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
    expect(input.doubloonPacks).toBe(0);
    expect(input.selectedShipIds).toEqual([3248404240]);
  });

  it('passes selected packs through when enabled', () => {
    const plan = makePlan({
      includeDoubloonPacks: true,
      doubloonPacks: 2
    });

    const input = toProjectionInput(plan);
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
    expect(parseStoredPlans('{"version":5,"plans":[]}')).toBeNull();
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

  it('migrates v2 plans with no selected ships', () => {
    const plan = makePlan();
    const oldPlan = { ...plan } as Record<string, unknown>;
    delete oldPlan.selectedShipIds;
    const raw = JSON.stringify({
      version: 2,
      activeId: plan.id,
      plans: [oldPlan]
    });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0].selectedShipIds).toEqual([]);
  });

  it('migrates v3 plans with no owned resource hints', () => {
    const plan = makePlan();
    const oldPlan = { ...plan } as Record<string, unknown>;
    delete oldPlan.ownedCoal;
    delete oldPlan.ownedSteel;
    delete oldPlan.ownedResearchPoints;
    const raw = JSON.stringify({
      version: 3,
      activeId: plan.id,
      plans: [oldPlan]
    });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0].ownedCoal).toBe(0);
    expect(parsed?.plans[0].ownedSteel).toBe(0);
    expect(parsed?.plans[0].ownedResearchPoints).toBe(0);
  });

  it('sanitizes out-of-range and malformed plan fields', () => {
    const sanitized = sanitizePlan({
      ...makePlan(),
      dailyBattles: 500,
      daysPerWeek: 99,
      totalDays: -4,
      doubloonPacks: 42,
      coal: -100,
      ownedCoal: -50,
      ownedSteel: 123.8,
      ownedResearchPoints: Number.POSITIVE_INFINITY,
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
    expect(sanitized?.ownedCoal).toBe(0);
    expect(sanitized?.ownedSteel).toBe(123);
    expect(sanitized?.ownedResearchPoints).toBe(0);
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
});
