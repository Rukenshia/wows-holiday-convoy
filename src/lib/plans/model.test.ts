import { describe, expect, it } from 'vitest';
import { earningDays, holidayConvoyEvent } from '$lib/calculator/event';
import { getDefaultAvailableDays } from '$lib/calculator/tokens';
import {
  battleStylePresets,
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
  it('starts from a full-earning-period plan with nothing selected', () => {
    const inputs = defaultPlanInputs(beforeEvent);

    expect(inputs.dailyBattles).toBe(
      battleStylePresets.find((preset) => preset.id === inputs.battleStyle)
        ?.battles
    );
    expect(inputs.totalDays).toBe(earningDays);
    expect(inputs.coal + inputs.steel + inputs.researchPoints).toBe(0);
    expect(inputs.ownedCoal).toBeNull();
    expect(inputs.doubloonPackChoices).toEqual({});
    expect(inputs.selectedShipIds).toEqual([]);
  });

  it('plans for the days that are left once the event is running', () => {
    const midEvent = new Date('2026-12-05T12:00:00Z');

    expect(defaultPlanInputs(midEvent).totalDays).toBe(
      getDefaultAvailableDays(midEvent)
    );
    expect(defaultPlanInputs(midEvent).totalDays).toBeLessThan(earningDays);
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
  it('maps plan fields', () => {
    const plan = makePlan({
      dailyBattles: 3,
      selectedShipIds: [firstShipOffer.id]
    });

    const input = toProjectionInput(plan, 12500);
    expect(input.startingTokens).toBe(12500);
    expect(input.battlesPerDay).toBe(3);
    expect(input.doubloonPackUpdates).toEqual([]);
    expect(input.selectedShipIds).toEqual([firstShipOffer.id]);
  });

  it('passes only planned packs through, in release order', () => {
    const plan = makePlan({
      doubloonPackChoices: {
        '16.0': 'planned',
        '15.7': 'bought',
        '15.9': 'planned'
      }
    });

    const input = toProjectionInput(plan);
    expect(input.doubloonPackUpdates).toEqual(['15.9', '16.0']);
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

  it('rejects missing, corrupt, unsupported, and unversioned payloads', () => {
    expect(parseStoredPlans(null)).toBeNull();
    expect(parseStoredPlans('not json')).toBeNull();
    expect(parseStoredPlans('{"version":2,"plans":[]}')).toBeNull();
    expect(parseStoredPlans('{"plans":[]}')).toBeNull();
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

  it('defaults missing selected ships to an empty selection', () => {
    const plan = makePlan();
    const partialPlan = { ...plan } as Record<string, unknown>;
    delete partialPlan.selectedShipIds;
    const raw = JSON.stringify({
      version: 1,
      activeId: plan.id,
      plans: [partialPlan]
    });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0].selectedShipIds).toEqual([]);
  });

  it('defaults missing owned resource hints to unspecified', () => {
    const plan = makePlan();
    const partialPlan = { ...plan } as Record<string, unknown>;
    delete partialPlan.ownedCoal;
    delete partialPlan.ownedSteel;
    delete partialPlan.ownedResearchPoints;
    const raw = JSON.stringify({
      version: 1,
      activeId: plan.id,
      plans: [partialPlan]
    });

    const parsed = parseStoredPlans(raw);
    expect(parsed?.plans[0].ownedCoal).toBeNull();
    expect(parsed?.plans[0].ownedSteel).toBeNull();
    expect(parsed?.plans[0].ownedResearchPoints).toBeNull();
  });

  it('preserves an explicit zero owned amount', () => {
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

  it('sanitizes out-of-range and malformed plan fields', () => {
    const sanitized = sanitizePlan({
      ...makePlan(),
      dailyBattles: 500,
      daysPerWeek: 99,
      totalDays: -4,
      doubloonPackChoices: {
        '15.7': 'bought',
        '15.8': 'maybe',
        '99.9': 'planned',
        '16.0': 'planned'
      },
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
    expect(sanitized?.doubloonPackChoices).toEqual({
      '15.7': 'bought',
      '16.0': 'planned'
    });
    expect(sanitized?.coal).toBe(0);
    expect(sanitized?.ownedCoal).toBeNull();
    expect(sanitized?.ownedSteel).toBe(123);
    expect(sanitized?.ownedResearchPoints).toBeNull();
    expect(sanitized?.paceMode).toBe('perWeek');
    expect(sanitized?.battleStyle).toBe('max');
    expect(sanitized?.colorIndex).toBe(0);
    expect(sanitized?.selectedShipIds).toEqual([firstShipOffer.id]);
  });

  it('migrates a legacy pack count to the packs still on offer', () => {
    const legacy = {
      ...makePlan(),
      doubloonPackChoices: undefined,
      includeDoubloonPacks: true,
      doubloonPacks: 2
    };

    expect(
      sanitizePlan(legacy, new Date('2026-12-05T12:00:00Z'))
        ?.doubloonPackChoices
    ).toEqual({ '15.11': 'planned', '16.0': 'planned' });
    expect(
      sanitizePlan({ ...legacy, doubloonPacks: 42 }, beforeEvent)
        ?.doubloonPackChoices
    ).toEqual(
      Object.fromEntries(
        holidayConvoyEvent.doubloonPacks.map((pack) => [pack.update, 'planned'])
      )
    );
    expect(
      sanitizePlan({ ...legacy, includeDoubloonPacks: false }, beforeEvent)
        ?.doubloonPackChoices
    ).toEqual({});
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
