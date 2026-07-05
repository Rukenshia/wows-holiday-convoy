import { describe, expect, it } from 'vitest';
import { defaultPlanInputs, type PlanInputs } from '$lib/plans/model';
import {
  buildGapRecommendations,
  goalCost,
  goalGap,
  recommendConversion,
  recommendPlayMore,
  recommendTrim
} from './recommendations';

const beforeEvent = new Date('2026-06-20T12:00:00Z');

function makePlan(overrides: Partial<PlanInputs> = {}): PlanInputs {
  return {
    ...defaultPlanInputs(beforeEvent),
    dailyBattles: 1,
    battleStyle: 'casual',
    daysPerWeek: 3,
    selectedShipIds: [3248404240, 3256759600],
    doubloonPacks: 2,
    includeDoubloonPacks: true,
    ...overrides
  };
}

describe('goal gap recommendations', () => {
  it('calculates goal cost and shortfall from selected purchases', () => {
    const plan = makePlan();

    expect(goalCost(plan)).toBe(48000);
    expect(goalGap(plan, beforeEvent)).toBe(25800);
    expect(buildGapRecommendations(plan, beforeEvent).gap).toBe(25800);
  });

  it('recommends the smallest sufficient single play change', () => {
    const recommendation = recommendPlayMore(makePlan(), 25800, beforeEvent);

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
        doubloonPacks: 7
      }),
      500000,
      beforeEvent
    );

    expect(recommendation).toMatchObject({
      kind: 'daysPerWeek',
      targetDaysPerWeek: 7,
      addedTokens: 30000,
      closesGap: false
    });
  });
});

describe('conversion recommendations', () => {
  it('offers single-resource requirements when owned amounts are unspecified', () => {
    const recommendation = recommendConversion(makePlan(), 25800);

    expect(recommendation?.mode).toBe('single');
    expect(recommendation?.options).toMatchObject([
      {
        resource: 'coal',
        amount: 86000,
        additionalAmount: 86000,
        closesGap: true
      },
      {
        resource: 'steel',
        amount: 8600,
        additionalAmount: 8600,
        closesGap: true
      },
      {
        resource: 'researchPoints',
        amount: 17200,
        additionalAmount: 17200,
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
        researchPoints: 7200,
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
});

describe('trim recommendations', () => {
  it('drops the most expensive goals until the plan is covered', () => {
    const recommendation = recommendTrim(makePlan(), 25800, beforeEvent);

    expect(recommendation).toMatchObject({
      droppedShipIds: [3256759600, 3248404240],
      doubloonPacks: 0,
      tokensSaved: 30000,
      closesGap: true,
      remainingTokens: 0
    });
    expect(recommendation?.droppedItems.map((item) => item.name)).toEqual([
      'Södermanland',
      'Statenland'
    ]);
  });
});
