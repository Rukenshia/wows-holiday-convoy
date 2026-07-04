import { describe, expect, it } from 'vitest';
import { earningDays, holidayConvoyEvent } from './event';
import {
  adviseGoalPace,
  calculateDailyTokens,
  calculateHolidayConvoy,
  calculateMissionTokens,
  calculateResourceTokens,
  getDefaultAvailableDays,
  projectHolidayConvoy,
  projectTokenTimeline,
  type ProjectionInput
} from './tokens';

const beforeEvent = new Date('2026-06-20T12:00:00Z');

describe('holiday convoy event constants', () => {
  it('derives inclusive earning days from August 12 through January 31', () => {
    expect(earningDays).toBe(173);
  });
});

describe('daily tokens', () => {
  it('uses the highest reached battle threshold', () => {
    expect(calculateDailyTokens(0)).toBe(0);
    expect(calculateDailyTokens(1)).toBe(300);
    expect(calculateDailyTokens(3)).toBe(700);
    expect(calculateDailyTokens(5)).toBe(1200);
    expect(calculateDailyTokens(9)).toBe(1200);
  });

  it('caps mission days to the hard-coded earning period', () => {
    expect(calculateMissionTokens(5, 999)).toBe(173 * 1200);
  });
});

describe('resource conversion', () => {
  it('honors minimum conversion amounts', () => {
    expect(
      calculateResourceTokens(4999, holidayConvoyEvent.resourceConversions.coal)
    ).toBe(0);
    expect(
      calculateResourceTokens(499, holidayConvoyEvent.resourceConversions.steel)
    ).toBe(0);
    expect(
      calculateResourceTokens(
        999,
        holidayConvoyEvent.resourceConversions.researchPoints
      )
    ).toBe(0);
  });

  it('converts each resource by the event rate', () => {
    expect(
      calculateResourceTokens(5000, holidayConvoyEvent.resourceConversions.coal)
    ).toBe(1500);
    expect(
      calculateResourceTokens(500, holidayConvoyEvent.resourceConversions.steel)
    ).toBe(1500);
    expect(
      calculateResourceTokens(
        1000,
        holidayConvoyEvent.resourceConversions.researchPoints
      )
    ).toBe(1500);
  });

  it('caps coal at 650,000 resource for 195,000 tokens', () => {
    expect(
      calculateResourceTokens(
        900000,
        holidayConvoyEvent.resourceConversions.coal
      )
    ).toBe(195000);
  });
});

describe('full calculator', () => {
  it('subtracts selected doubloon packs and converts leftover tokens to credits', () => {
    const result = calculateHolidayConvoy({
      dailyBattles: 5,
      daysPlayed: 1,
      coal: 5000,
      steel: 500,
      researchPoints: 1000,
      doubloonPacks: 1
    });

    expect(result.grossTokens).toBe(5700);
    expect(result.doubloonPackCost).toBe(9000);
    expect(result.remainingTokens).toBe(0);
    expect(result.leftoverCredits).toBe(0);
  });

  it('subtracts selected ship purchases from remaining tokens', () => {
    const result = calculateHolidayConvoy({
      dailyBattles: 5,
      daysPlayed: 20,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      selectedShipIds: [3248404240]
    });

    expect(result.missionTokens).toBe(24000);
    expect(result.shipPurchaseCost).toBe(12000);
    expect(result.remainingTokens).toBe(12000);
  });
});

describe('token projection', () => {
  it('defaults to the whole earning period before the event starts', () => {
    expect(getDefaultAvailableDays(beforeEvent)).toBe(earningDays);
  });

  it('maps a weekly cadence to capped effective play-days', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 5,
      paceMode: 'perWeek',
      daysPerWeek: 5,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      now: beforeEvent
    });

    // floor(173 / 7 * 5) = 123 play-days at 1,200 tokens each.
    expect(result.effectivePlayDays).toBe(123);
    expect(result.missionTokens).toBe(147600);
    expect(result.projectedTokens).toBe(147600);
    expect(result.goal).toBeNull();
  });

  it('never exceeds the calendar window when playing every day', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 5,
      paceMode: 'perWeek',
      daysPerWeek: 7,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      now: beforeEvent
    });

    expect(result.effectivePlayDays).toBe(173);
    expect(result.projectedTokens).toBe(207600);
  });

  it('clamps total-days pace to the earning window', () => {
    expect(
      projectHolidayConvoy({
        battlesPerDay: 5,
        paceMode: 'total',
        totalDays: 50,
        coal: 0,
        steel: 0,
        researchPoints: 0,
        doubloonPacks: 0,
        now: beforeEvent
      }).effectivePlayDays
    ).toBe(50);

    expect(
      projectHolidayConvoy({
        battlesPerDay: 5,
        paceMode: 'total',
        totalDays: 999,
        coal: 0,
        steel: 0,
        researchPoints: 0,
        doubloonPacks: 0,
        now: beforeEvent
      }).effectivePlayDays
    ).toBe(173);
  });

  it('marks a goal covered when resources alone meet it', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 5,
      paceMode: 'perWeek',
      daysPerWeek: 5,
      coal: 50000,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      targetTokens: 10000,
      now: beforeEvent
    });

    expect(result.totalResourceTokens).toBe(15000);
    expect(result.goal?.status).toBe('covered');
    expect(result.goal?.playDaysNeeded).toBe(0);
    expect(result.goal?.surplusTokens).toBe(152600);
  });

  it('projects a reachable goal to a calendar date in weekly mode', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 3,
      paceMode: 'perWeek',
      daysPerWeek: 5,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      targetTokens: 54000,
      now: beforeEvent
    });

    // ceil(54000 / 700) = 78 play-days; the 78th lands 107 days after Aug 12.
    expect(result.goal?.status).toBe('reachable');
    expect(result.goal?.playDaysNeeded).toBe(78);
    expect(result.goal?.weeksNeeded).toBeCloseTo(15.6, 5);
    expect(result.goal?.reachDateIso).toBe('2026-11-27');
    expect(result.goal?.surplusTokens).toBe(32100);
  });

  it('reaches a goal within a total-days budget without a date', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 3,
      paceMode: 'total',
      totalDays: 120,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      targetTokens: 54000,
      now: beforeEvent
    });

    expect(result.effectivePlayDays).toBe(120);
    expect(result.goal?.status).toBe('reachable');
    expect(result.goal?.playDaysNeeded).toBe(78);
    expect(result.goal?.reachDateIso).toBeNull();
  });

  it('marks a goal short when it cannot fit in the window', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 5,
      paceMode: 'perWeek',
      daysPerWeek: 7,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      targetTokens: 400000,
      now: beforeEvent
    });

    expect(result.goal?.status).toBe('short');
    expect(result.goal?.shortfallTokens).toBe(192400);
    expect(result.goal?.reachDateIso).toBeNull();
  });

  it('adds doubloon-pack spending to what the goal needs from missions', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 3,
      paceMode: 'total',
      totalDays: 172,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 1,
      targetTokens: 54000,
      now: beforeEvent
    });

    expect(result.doubloonPackCost).toBe(9000);
    expect(result.goal?.requiredMissionTokens).toBe(63000);
    expect(result.goal?.playDaysNeeded).toBe(90);
  });

  it('adds selected ship spending to what the goal needs from missions', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 3,
      paceMode: 'total',
      totalDays: 120,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      selectedShipIds: [3248404240],
      targetTokens: 54000,
      now: beforeEvent
    });

    expect(result.shipPurchaseCost).toBe(12000);
    expect(result.goal?.requiredMissionTokens).toBe(66000);
    expect(result.goal?.playDaysNeeded).toBe(95);
  });

  it('is short when the pace earns no tokens', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 0,
      paceMode: 'perWeek',
      daysPerWeek: 5,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      targetTokens: 1000,
      now: beforeEvent
    });

    expect(result.goal?.status).toBe('short');
  });
});

describe('goal pace advice', () => {
  const baseInput: ProjectionInput = {
    battlesPerDay: 3,
    paceMode: 'perWeek',
    daysPerWeek: 2,
    coal: 0,
    steel: 0,
    researchPoints: 0,
    doubloonPacks: 0,
    targetTokens: 54000,
    now: beforeEvent
  };

  it('returns null without a goal or when the goal is already met', () => {
    expect(
      adviseGoalPace({ ...baseInput, targetTokens: undefined })
    ).toBeNull();
    expect(adviseGoalPace({ ...baseInput, daysPerWeek: 5 })).toBeNull();
    expect(
      adviseGoalPace({ ...baseInput, coal: 650000, targetTokens: 10000 })
    ).toBeNull();
  });

  it('suggests the smallest days-per-week increase that reaches the goal', () => {
    // 2 d/wk at 700 tokens/day earns 34,300; 4 d/wk earns 68,600 >= 54,000.
    expect(adviseGoalPace(baseInput)).toEqual({
      kind: 'moreDays',
      daysPerWeek: 4,
      extraDaysPerWeek: 2
    });
  });

  it('suggests a higher battle tier when the week is already full', () => {
    // 7 d/wk at 300 tokens/day earns 51,900; tier 3 earns 121,100.
    expect(
      adviseGoalPace({ ...baseInput, battlesPerDay: 1, daysPerWeek: 7 })
    ).toEqual({
      kind: 'moreBattles',
      battlesPerDay: 3,
      tokensPerDay: 700
    });
  });

  it('suggests extra total days in total mode', () => {
    // ceil(54,000 / 700) = 78 play-days needed.
    expect(
      adviseGoalPace({ ...baseInput, paceMode: 'total', totalDays: 50 })
    ).toEqual({
      kind: 'moreTotalDays',
      totalDays: 78,
      extraDays: 28
    });
  });

  it('returns null when no single adjustment can reach the goal', () => {
    expect(
      adviseGoalPace({
        ...baseInput,
        battlesPerDay: 5,
        daysPerWeek: 7,
        targetTokens: 400000
      })
    ).toBeNull();
  });

  it('prefers more days over more battles when both would work', () => {
    // 5 d/wk at tier 5 would also work, but 4 d/wk at tier 3 is enough.
    expect(adviseGoalPace(baseInput)?.kind).toBe('moreDays');
  });

  it('accounts for doubloon-pack spending in the required pace', () => {
    // Target 54,000 + 9,000 pack = 63,000; 4 d/wk earns 68,600.
    expect(adviseGoalPace({ ...baseInput, doubloonPacks: 1 })).toEqual({
      kind: 'moreDays',
      daysPerWeek: 4,
      extraDaysPerWeek: 2
    });
  });
});

describe('token timeline', () => {
  const baseInput: ProjectionInput = {
    battlesPerDay: 5,
    paceMode: 'perWeek',
    daysPerWeek: 5,
    coal: 0,
    steel: 0,
    researchPoints: 0,
    doubloonPacks: 0,
    now: beforeEvent
  };

  it('starts at the event start with resource tokens only', () => {
    const timeline = projectTokenTimeline({ ...baseInput, coal: 50000 });

    expect(timeline[0]).toEqual({
      dateIso: '2026-08-12',
      playDaysElapsed: 0,
      cumulativeTokens: 15000
    });
  });

  it('ends on the last event day matching the headline projection', () => {
    const inputs: ProjectionInput[] = [
      baseInput,
      { ...baseInput, paceMode: 'total', totalDays: 120 },
      { ...baseInput, coal: 50000, doubloonPacks: 1, targetTokens: 54000 },
      { ...baseInput, battlesPerDay: 3, daysPerWeek: 2 }
    ];

    for (const input of inputs) {
      const timeline = projectTokenTimeline(input);
      const lastPoint = timeline.at(-1);

      expect(lastPoint?.dateIso).toBe('2027-01-31');
      expect(lastPoint?.cumulativeTokens).toBe(
        projectHolidayConvoy(input).projectedTokens
      );
    }
  });

  it('never decreases between points', () => {
    const timeline = projectTokenTimeline({
      ...baseInput,
      coal: 50000,
      doubloonPacks: 2
    });

    for (let i = 1; i < timeline.length; i += 1) {
      expect(timeline[i].cumulativeTokens).toBeGreaterThanOrEqual(
        timeline[i - 1].cumulativeTokens
      );
    }
  });

  it('accrues the first daysPerWeek days of each week in weekly mode', () => {
    const everyDay = projectTokenTimeline({ ...baseInput, daysPerWeek: 7 });
    expect(everyDay[1].playDaysElapsed).toBe(7);
    expect(everyDay[1].cumulativeTokens).toBe(7 * 1200);

    const twoDays = projectTokenTimeline({
      ...baseInput,
      battlesPerDay: 3,
      daysPerWeek: 2
    });
    expect(twoDays[1].playDaysElapsed).toBe(2);
    expect(twoDays[1].cumulativeTokens).toBe(2 * 700);
  });

  it('front-loads play days in total mode', () => {
    const timeline = projectTokenTimeline({
      ...baseInput,
      paceMode: 'total',
      totalDays: 5
    });

    expect(timeline[1].playDaysElapsed).toBe(5);
    expect(timeline[1].cumulativeTokens).toBe(5 * 1200);
    expect(timeline.at(-1)?.cumulativeTokens).toBe(5 * 1200);
  });

  it('clamps early points at zero while doubloon packs outweigh resources', () => {
    const timeline = projectTokenTimeline({
      ...baseInput,
      coal: 50000,
      doubloonPacks: 2
    });

    expect(timeline[0].cumulativeTokens).toBe(0);
    expect(timeline.at(-1)?.cumulativeTokens).toBe(
      projectHolidayConvoy({
        ...baseInput,
        coal: 50000,
        doubloonPacks: 2
      }).projectedTokens
    );
  });

  it('samples weekly by default and daily on request', () => {
    const weekly = projectTokenTimeline(baseInput);
    const expectedWeekly = Math.floor((earningDays - 1) / 7) + 2;
    expect(weekly).toHaveLength(expectedWeekly);
    expect(weekly[1].dateIso).toBe('2026-08-18');

    const daily = projectTokenTimeline(baseInput, { sampleEveryDays: 1 });
    expect(daily).toHaveLength(earningDays + 1);
  });

  it('collapses to a single resources-only point after the event ends', () => {
    const afterEvent = new Date('2027-02-15T12:00:00Z');
    const timeline = projectTokenTimeline({
      ...baseInput,
      coal: 50000,
      now: afterEvent
    });

    expect(timeline).toHaveLength(1);
    expect(timeline[0].playDaysElapsed).toBe(0);
    expect(timeline[0].cumulativeTokens).toBe(15000);
  });
});
