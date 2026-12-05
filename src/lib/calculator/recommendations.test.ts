import { describe, expect, it } from 'vitest';
import { defaultPlanInputs, type PlanInputs } from '$lib/plans/model';
import type { DoubloonPackChoices } from './doubloon-packs';
import { holidayConvoyEvent } from './event';
import { shipShopOffers } from '$lib/shop/generated-ship-offers';
import {
  buildGapRecommendations,
  goalCost,
  recommendConversion,
  recommendPlayMore
} from './recommendations';

const beforeEvent = new Date('2026-06-20T12:00:00Z');
const firstShipOffer = shipShopOffers[0];
const secondShipOffer = shipShopOffers[1];
const defaultGoalCost =
  firstShipOffer.tokenCost + secondShipOffer.tokenCost + 18000;
const defaultGoalGap = defaultGoalCost - 22200;

function plannedPacks(count: number): DoubloonPackChoices {
  return Object.fromEntries(
    holidayConvoyEvent.doubloonPacks
      .slice(0, count)
      .map((pack) => [pack.update, 'planned'])
  );
}

function makePlan(overrides: Partial<PlanInputs> = {}): PlanInputs {
  return {
    ...defaultPlanInputs(beforeEvent),
    dailyBattles: 1,
    battleStyle: 'casual',
    daysPerWeek: 3,
    selectedShipIds: [firstShipOffer.id, secondShipOffer.id],
    doubloonPackChoices: plannedPacks(2),
    ...overrides
  };
}

describe('goal gap recommendations', () => {
  it('calculates goal cost and shortfall from selected purchases', () => {
    const plan = makePlan();

    expect(goalCost(plan, beforeEvent)).toBe(defaultGoalCost);
    expect(buildGapRecommendations(plan, { now: beforeEvent }).gap).toBe(
      defaultGoalGap
    );
  });

  it('leaves bought and missed packs out of the goal mid-event', () => {
    const plan = makePlan({
      selectedShipIds: [],
      doubloonPackChoices: {
        '15.7': 'bought',
        '15.8': 'planned',
        '15.10': 'bought',
        '15.11': 'planned',
        '16.0': 'planned'
      }
    });

    // 15.8 ended in October, so only 15.11 and 16.0 are still to buy.
    expect(goalCost(plan, new Date('2026-12-05T12:00:00Z'))).toBe(18000);
  });

  it('counts the shared existing balance toward every goal', () => {
    const plan = makePlan();

    expect(
      buildGapRecommendations(plan, {
        now: beforeEvent,
        startingTokens: 10000
      }).gap
    ).toBe(defaultGoalGap - 10000);
  });

  it('recommends the smallest sufficient single play change', () => {
    const recommendation = recommendPlayMore(
      makePlan({
        selectedShipIds: [],
        // 15.8 onwards: at 3 battles on 3 days a week, the first four weeks
        // aren't enough for the 15.7 pack before 15.8 replaces it.
        doubloonPackChoices: {
          '15.8': 'planned',
          '15.9': 'planned',
          '15.10': 'planned',
          '15.11': 'planned',
          '16.0': 'planned'
        }
      }),
      25800,
      { now: beforeEvent }
    );

    expect(recommendation).toMatchObject({
      kind: 'battleTier',
      targetDailyBattles: 3,
      targetBattleStyle: 'steady',
      addedTokens: 29600,
      closesGap: true
    });
    expect(recommendation?.lastGoalDateIso).not.toBeNull();
  });

  it('falls back to the best available play change when none closes the gap', () => {
    const recommendation = recommendPlayMore(
      makePlan({
        dailyBattles: 5,
        battleStyle: 'max',
        daysPerWeek: 6,
        selectedShipIds: [],
        doubloonPackChoices: plannedPacks(6)
      }),
      500000,
      { now: beforeEvent }
    );

    expect(recommendation).toMatchObject({
      kind: 'daysPerWeek',
      targetDaysPerWeek: 7,
      addedTokens: 30000,
      closesGap: false
    });
  });

  it('recommends more total play days in total mode', () => {
    const recommendation = recommendPlayMore(
      makePlan({
        paceMode: 'total',
        totalDays: 10,
        selectedShipIds: [],
        doubloonPackChoices: plannedPacks(2)
      }),
      20000,
      { now: beforeEvent }
    );

    expect(recommendation?.kind).toBe('totalDays');
    expect(recommendation?.targetTotalDays).toBeGreaterThan(10);
    expect(recommendation?.addedTokens).toBeGreaterThan(0);
  });

  it('recommends nothing when the goal is already covered', () => {
    expect(recommendPlayMore(makePlan(), 0, { now: beforeEvent })).toBeNull();
    expect(recommendConversion(makePlan(), 0)).toBeNull();
  });
});

describe('conversion recommendations', () => {
  it('offers single-resource requirements when owned amounts are unspecified', () => {
    const recommendation = recommendConversion(makePlan(), 25800);

    expect(recommendation?.mode).toBe('single');
    expect(recommendation?.options).toMatchObject([
      {
        resource: 'coal',
        amount: 90000,
        additionalAmount: 90000,
        closesGap: true
      },
      {
        resource: 'steel',
        amount: 9000,
        additionalAmount: 9000,
        closesGap: true
      },
      {
        resource: 'researchPoints',
        amount: 18000,
        additionalAmount: 18000,
        closesGap: true
      }
    ]);
  });

  it('rounds up to bundles and enforces minimum conversion thresholds', () => {
    const recommendation = recommendConversion(
      defaultPlanInputs(beforeEvent),
      1
    );

    expect(recommendation?.options).toMatchObject([
      { resource: 'coal', amount: 5000, addedTokens: 1500 },
      { resource: 'steel', amount: 500, addedTokens: 1500 },
      { resource: 'researchPoints', amount: 1000, addedTokens: 1500 }
    ]);
  });

  it('reports additional amounts after current conversions', () => {
    const recommendation = recommendConversion(makePlan({ coal: 5000 }), 3000);
    const coal = recommendation?.options.find(
      (option) => option.resource === 'coal'
    );

    expect(coal).toMatchObject({
      amount: 15000,
      additionalAmount: 10000,
      addedTokens: 3000,
      closesGap: true
    });
  });

  it('honors the coal cap', () => {
    const recommendation = recommendConversion(
      defaultPlanInputs(beforeEvent),
      200000
    );
    const coal = recommendation?.options.find(
      (option) => option.resource === 'coal'
    );

    expect(coal).toMatchObject({
      amount: 650000,
      addedTokens: 195000,
      closesGap: false,
      remainingTokens: 5000
    });
  });

  it('builds an owned-resource mix in coal, research points, steel order', () => {
    const recommendation = recommendConversion(
      makePlan({
        ownedCoal: 50000,
        ownedResearchPoints: 10000,
        ownedSteel: 10000
      }),
      25800
    );

    expect(recommendation).toMatchObject({
      mode: 'ownedMix',
      closesGap: true,
      remainingTokens: 0,
      setAmounts: {
        coal: 50000,
        researchPoints: 8000,
        steel: 0
      }
    });
    expect(recommendation?.mix.map((option) => option.resource)).toEqual([
      'coal',
      'researchPoints'
    ]);
  });

  it('flags a partial owned-resource close', () => {
    const recommendation = recommendConversion(
      makePlan({ ownedCoal: 50000 }),
      25800
    );

    expect(recommendation).toMatchObject({
      mode: 'ownedMix',
      addedTokens: 15000,
      closesGap: false,
      remainingTokens: 10800
    });
  });

  it('falls back to unspecified resources when owned amounts run out', () => {
    const recommendation = recommendConversion(
      makePlan({ ownedCoal: 50000 }),
      25800
    );

    expect(recommendation?.options).toMatchObject([
      {
        resource: 'steel',
        amount: 4000,
        closesGap: true
      },
      {
        resource: 'researchPoints',
        amount: 8000,
        closesGap: true
      }
    ]);
  });

  it('only uses full blocks from owned resources', () => {
    const recommendation = recommendConversion(
      makePlan({ ownedCoal: 12345 }),
      25800
    );

    expect(recommendation).toMatchObject({
      mode: 'ownedMix',
      closesGap: false,
      remainingTokens: 22800,
      setAmounts: {
        coal: 10000,
        researchPoints: 0,
        steel: 0
      }
    });
    expect(recommendation?.mix).toMatchObject([
      {
        resource: 'coal',
        amount: 10000,
        addedTokens: 3000
      }
    ]);
  });

  it('treats an explicit zero-owned resource as a constraint, not unspecified', () => {
    // The user said they own no coal, so we must switch to the owned-constrained
    // mode rather than the single-resource mode that would recommend coal.
    const recommendation = recommendConversion(
      makePlan({ ownedCoal: 0 }),
      25800
    );

    expect(recommendation?.mode).toBe('ownedMix');
    expect(recommendation?.mix).toEqual([]);
    expect(recommendation?.options.map((option) => option.resource)).toEqual([
      'steel',
      'researchPoints'
    ]);
  });

  it('excludes explicitly zero-owned resources from fallbacks', () => {
    const recommendation = recommendConversion(
      makePlan({ ownedCoal: 50000, ownedSteel: 0 }),
      25800
    );

    expect(recommendation?.options.map((option) => option.resource)).toEqual([
      'researchPoints'
    ]);
  });

  it('offers no fallbacks when every owned amount is specified', () => {
    const recommendation = recommendConversion(
      makePlan({ ownedCoal: 50000, ownedSteel: 0, ownedResearchPoints: 0 }),
      25800
    );

    expect(recommendation).toMatchObject({
      mode: 'ownedMix',
      closesGap: false,
      remainingTokens: 10800
    });
    expect(recommendation?.options).toEqual([]);
  });
});
