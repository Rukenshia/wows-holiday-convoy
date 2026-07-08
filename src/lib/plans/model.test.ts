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
import { shipShopOffers } from '$lib/shop/generated-ship-offers';

const beforeEvent = new Date('2026-06-20T12:00:00Z');
const firstShipOffer = shipShopOffers[0];
const secondShipOffer = shipShopOffers[1];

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
      ownedCoal: null,
      ownedSteel: null,
      ownedResearchPoints: null,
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
      selectedShipIds: [firstShipOffer.id]
    });

    const input = toProjectionInput(plan);
    expect(input.battlesPerDay).toBe(3);
    expect(input.doubloonPacks).toBe(0);
    expect(input.selectedShipIds).toEqual([firstShipOffer.id]);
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
    expect(parseStoredPlans('{"version":6,"plans":[]}')).toBeNull();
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
    expect(parsed?.plans[0].ownedCoal).toBeNull();
    expect(parsed?.plans[0].ownedSteel).toBeNull();
    expect(parsed?.plans[0].ownedResearchPoints).toBeNull();
  });

  it('preserves an explicit zero owned amount on the current storage version', () => {
    const plan = makePlan({
      ownedCoal: 0,
      ownedSteel: 20000,
      ownedResearchPoints: null
    });
    const parsed = parseStoredPlans(serializePlans([plan], plan.id));

    expect(parsed?.plans[0].ownedCoal).toBe(0);
    expect(parsed?.plans[0].ownedSteel).toBe(20000);
    expect(parsed?.plans[0].ownedResearchPoints).toBeNull();
  });

  it('treats legacy prefilled zero owned amounts as unspecified', () => {
    const sanitized = sanitizePlan(
      {
        ...makePlan(),
        ownedCoal: 0,
        ownedSteel: 20000,
        ownedResearchPoints: 0
      },
      true
    );

    expect(sanitized?.ownedCoal).toBeNull();
    expect(sanitized?.ownedSteel).toBe(20000);
    expect(sanitized?.ownedResearchPoints).toBeNull();
  });

  it('migrates legacy stored plans that used zero as the unspecified default', () => {
    const plan = makePlan({ ownedCoal: 0, ownedSteel: 20000 });
    const raw = JSON.stringify({
      version: 4,
      activeId: plan.id,
      plans: [plan]
    });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0].ownedCoal).toBeNull();
    expect(parsed?.plans[0].ownedSteel).toBe(20000);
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
      selectedShipIds: [firstShipOffer.id, firstShipOffer.id, 123]
    });

    expect(sanitized).not.toBeNull();
    expect(sanitized?.dailyBattles).toBe(99);
    expect(sanitized?.daysPerWeek).toBe(7);
    expect(sanitized?.totalDays).toBe(0);
    expect(sanitized?.doubloonPacks).toBe(6);
    expect(sanitized?.coal).toBe(0);
    expect(sanitized?.ownedCoal).toBeNull();
    expect(sanitized?.ownedSteel).toBe(123);
    expect(sanitized?.ownedResearchPoints).toBeNull();
    expect(sanitized?.paceMode).toBe('perWeek');
    expect(sanitized?.battleStyle).toBe('max');
    expect(sanitized?.colorIndex).toBe(0);
    expect(sanitized?.selectedShipIds).toEqual([firstShipOffer.id]);
  });

  it('sanitizes stale selected ship ids', () => {
    expect(
      sanitizeSelectedShipIds([
        firstShipOffer.id,
        123,
        `${firstShipOffer.id}`,
        secondShipOffer.id
      ])
    ).toEqual([firstShipOffer.id, secondShipOffer.id]);
  });

  it('rejects plans without a usable id or name', () => {
    expect(sanitizePlan({ ...makePlan(), id: '' })).toBeNull();
    expect(sanitizePlan({ ...makePlan(), name: 7 })).toBeNull();
    expect(sanitizePlan('nope')).toBeNull();
  });
});
