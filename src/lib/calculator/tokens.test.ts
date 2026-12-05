import { describe, expect, it } from 'vitest';
import { earningDays, holidayConvoyEvent } from './event';
import {
  calculateDailyTokens,
  calculateHolidayConvoy,
  calculateMissionTokens,
  calculateResourceTokens,
  getDefaultAvailableDays,
  projectHolidayConvoy,
  projectTokenTimeline,
  schedulePurchases,
  snapResourceConversionAmount,
  type ProjectionInput
} from './tokens';
import { shipShopOffers } from '$lib/shop/generated-ship-offers';

const beforeEvent = new Date('2026-06-20T12:00:00Z');

function packUpdates(count: number): string[] {
  return holidayConvoyEvent.doubloonPacks
    .slice(0, count)
    .map((pack) => pack.update);
}
const firstShipOffer = shipShopOffers[0];
const secondShipOffer = shipShopOffers[1];
const exactSharedPlanFirstShipOffer = shipShopOffers.find(
  (offer) => offer.id === 1507004
)!;
const unreleasedShipOffer = shipShopOffers.find(
  (offer) => offer.id === 1511002
)!;

describe('holiday convoy event constants', () => {
  it('derives inclusive earning days from August 12 through January 31', () => {
    expect(earningDays).toBe(173);
  });

  it('keeps the spending deadline after the earning period', () => {
    expect(holidayConvoyEvent.earningPeriod.endsOn).toBe('2027-01-31');
    expect(holidayConvoyEvent.spendingPeriod.endsOn).toBe('2027-02-10');
  });

  it('records the doubloon value of each doubloon pack', () => {
    expect(holidayConvoyEvent.doubloonPackDoubloons).toBe(3000);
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

  it('only counts full minimum conversion blocks', () => {
    expect(
      calculateResourceTokens(5010, holidayConvoyEvent.resourceConversions.coal)
    ).toBe(1500);
    expect(
      calculateResourceTokens(9999, holidayConvoyEvent.resourceConversions.coal)
    ).toBe(1500);
    expect(
      calculateResourceTokens(
        10000,
        holidayConvoyEvent.resourceConversions.coal
      )
    ).toBe(3000);
    expect(
      calculateResourceTokens(999, holidayConvoyEvent.resourceConversions.steel)
    ).toBe(1500);
    expect(
      calculateResourceTokens(
        1999,
        holidayConvoyEvent.resourceConversions.researchPoints
      )
    ).toBe(1500);
  });

  it('snaps conversion amounts to valid blocks', () => {
    expect(
      snapResourceConversionAmount(
        12345,
        holidayConvoyEvent.resourceConversions.coal
      )
    ).toBe(10000);
    expect(
      snapResourceConversionAmount(
        4999,
        holidayConvoyEvent.resourceConversions.coal
      )
    ).toBe(0);
    expect(
      snapResourceConversionAmount(
        1234,
        holidayConvoyEvent.resourceConversions.steel
      )
    ).toBe(1000);
    expect(
      snapResourceConversionAmount(
        900000,
        holidayConvoyEvent.resourceConversions.coal
      )
    ).toBe(650000);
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
  it('adds an existing token balance before projected earnings', () => {
    const result = calculateHolidayConvoy({
      startingTokens: 12500,
      dailyBattles: 3,
      daysPlayed: 2,
      coal: 5000,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0
    });

    expect(result.startingTokens).toBe(12500);
    expect(result.missionTokens).toBe(1400);
    expect(result.totalResourceTokens).toBe(1500);
    expect(result.grossTokens).toBe(15400);
    expect(result.remainingTokens).toBe(15400);
  });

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
      daysPlayed: 60,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPacks: 0,
      selectedShipIds: [firstShipOffer.id]
    });

    expect(result.missionTokens).toBe(72000);
    expect(result.shipPurchaseCost).toBe(firstShipOffer.tokenCost);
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
      doubloonPackUpdates: [],
      now: beforeEvent
    });

    // floor(173 / 7 * 5) = 123 play-days at 1,200 tokens each.
    expect(result.effectivePlayDays).toBe(123);
    expect(result.missionTokens).toBe(147600);
    expect(result.projectedTokens).toBe(147600);
  });

  it('never exceeds the calendar window when playing every day', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 5,
      paceMode: 'perWeek',
      daysPerWeek: 7,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: [],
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
        doubloonPackUpdates: [],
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
        doubloonPackUpdates: [],
        now: beforeEvent
      }).effectivePlayDays
    ).toBe(173);
  });

  it('keeps unaffordable requested purchases out of the final balance', () => {
    const result = projectHolidayConvoy({
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: 10,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      selectedShipIds: [secondShipOffer.id],
      now: beforeEvent
    });

    expect(result.grossTokens).toBe(12000);
    expect(result.shipPurchaseCost).toBe(secondShipOffer.tokenCost);
    expect(result.doubloonPackCost).toBe(9000);
    expect(result.purchaseSchedule.spentTokens).toBe(9000);
    expect(result.purchaseSchedule.unaffordableTokens).toBe(
      secondShipOffer.tokenCost
    );
    expect(result.projectedTokens).toBe(3000);
  });
});

describe('purchase scheduling', () => {
  it('uses an existing balance for immediate purchases', () => {
    const schedule = schedulePurchases({
      startingTokens: firstShipOffer.tokenCost,
      battlesPerDay: 0,
      paceMode: 'total',
      totalDays: 0,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: [],
      selectedShipIds: [firstShipOffer.id],
      now: beforeEvent
    });

    expect(schedule.purchases[0]).toMatchObject({
      affordable: true,
      elapsedDays: 0,
      dateIso: '2026-08-12',
      balanceBefore: firstShipOffer.tokenCost,
      balanceAfter: 0
    });
  });

  it('schedules time-limited packs before ships', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: 60,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      selectedShipIds: [firstShipOffer.id],
      now: beforeEvent
    });

    expect(schedule.purchases.map((purchase) => purchase.key)).toEqual([
      'pack-0',
      `ship-${firstShipOffer.id}`
    ]);
    expect(schedule.purchases[0]).toMatchObject({
      affordable: true,
      elapsedDays: 8,
      dateIso: '2026-08-19',
      balanceBefore: 9600,
      balanceAfter: 600
    });
    expect(schedule.purchases[1]).toMatchObject({
      affordable: true,
      elapsedDays: 58,
      dateIso: '2026-10-08',
      balanceBefore: 60600,
      balanceAfter: 600
    });
    expect(schedule.spentTokens).toBe(firstShipOffer.tokenCost + 9000);
  });

  it('models doubloon packs as one purchase per update, capped at six', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: earningDays,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(7),
      now: beforeEvent
    });

    expect(
      schedule.purchases.map(
        ({ name, releaseDate, expiresOn, dateIsApproximate }) => ({
          name,
          releaseDate,
          expiresOn,
          dateIsApproximate
        })
      )
    ).toEqual(
      holidayConvoyEvent.doubloonPacks.map((pack, index, packs) => ({
        name: `Doubloon pack (${pack.update})`,
        releaseDate: pack.releaseDate,
        expiresOn:
          packs[index + 1]?.releaseDate === undefined
            ? holidayConvoyEvent.spendingPeriod.endsOn
            : new Date(
                Date.parse(`${packs[index + 1].releaseDate}T00:00:00Z`) -
                  86_400_000
              )
                .toISOString()
                .slice(0, 10),
        dateIsApproximate: pack.releaseDateApproximate
      }))
    );
    expect(schedule.purchases).toHaveLength(6);
  });

  it('waits for later doubloon pack release dates even when tokens are ready', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 0,
      paceMode: 'total',
      totalDays: 0,
      coal: 60000,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(2),
      now: beforeEvent
    });

    expect(schedule.purchases[0]).toMatchObject({
      key: 'pack-0',
      releaseDate: '2026-08-12',
      dateIsApproximate: false,
      affordable: true,
      elapsedDays: 0,
      dateIso: '2026-08-12',
      balanceBefore: 18000,
      balanceAfter: 9000
    });
    expect(schedule.purchases[1]).toMatchObject({
      key: 'pack-1',
      releaseDate: '2026-09-09',
      dateIsApproximate: true,
      affordable: true,
      elapsedDays: 29,
      dateIso: '2026-09-09',
      balanceBefore: 9000,
      balanceAfter: 0
    });
  });

  it('does not schedule a pack after its update has ended', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 1,
      paceMode: 'perWeek',
      daysPerWeek: 5,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(2),
      now: beforeEvent
    });

    expect(schedule.purchases[0]).toMatchObject({
      key: 'pack-0',
      expiresOn: '2026-09-08',
      affordable: false,
      dateIso: null
    });
    expect(schedule.purchases[1]).toMatchObject({
      key: 'pack-1',
      expiresOn: '2026-10-06',
      affordable: true,
      dateIso: '2026-09-20'
    });
  });

  it('drops a planned pack once its update has ended', () => {
    const input = {
      battlesPerDay: 0,
      paceMode: 'total' as const,
      totalDays: 0,
      coal: 60000,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      now: new Date('2026-09-15T12:00:00Z')
    };

    expect(schedulePurchases(input)).toEqual({
      purchases: [],
      spentTokens: 0,
      unaffordableTokens: 0
    });
    expect(projectHolidayConvoy(input).doubloonPackCost).toBe(0);
  });

  it('plans the remaining packs mid-event without counting ended ones', () => {
    const schedule = schedulePurchases({
      startingTokens: 27000,
      battlesPerDay: 0,
      paceMode: 'total',
      totalDays: 0,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: ['15.10', '15.11', '16.0'],
      now: new Date('2026-12-05T12:00:00Z')
    });

    // 15.10 ended on Dec 1, the day before 15.11 came out.
    expect(schedule.unaffordableTokens).toBe(0);
    expect(schedule.purchases.map((purchase) => purchase.key)).toEqual([
      'pack-4',
      'pack-5'
    ]);
    expect(schedule.purchases.every((purchase) => purchase.affordable)).toBe(
      true
    );
  });

  it('schedules selected ships in selection order instead of shop order', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: 120,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: [],
      selectedShipIds: [secondShipOffer.id, firstShipOffer.id],
      now: beforeEvent
    });

    expect(schedule.purchases.map((purchase) => purchase.key)).toEqual([
      `ship-${secondShipOffer.id}`,
      `ship-${firstShipOffer.id}`
    ]);
  });

  it('allows day-0 purchases funded purely by resource conversions', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 0,
      paceMode: 'total',
      totalDays: 0,
      coal: 200000,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: [],
      selectedShipIds: [firstShipOffer.id],
      now: beforeEvent
    });

    expect(schedule.purchases[0]).toMatchObject({
      affordable: true,
      elapsedDays: 0,
      dateIso: '2026-08-12',
      balanceBefore: firstShipOffer.tokenCost,
      balanceAfter: 0
    });
    expect(schedule.spentTokens).toBe(firstShipOffer.tokenCost);
  });

  it('waits for a ship release date even when tokens are ready earlier', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 0,
      paceMode: 'total',
      totalDays: 0,
      coal: 650000,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: [],
      selectedShipIds: [unreleasedShipOffer.id],
      now: beforeEvent
    });

    expect(schedule.purchases[0]).toMatchObject({
      affordable: true,
      elapsedDays: 113,
      dateIso: '2026-12-02',
      balanceBefore: 195000,
      balanceAfter: 55000
    });
    expect(schedule.spentTokens).toBe(unreleasedShipOffer.tokenCost);
  });

  it('flags unaffordable purchases while still scheduling later cheaper ones', () => {
    const schedule = schedulePurchases({
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: 10,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      selectedShipIds: [secondShipOffer.id],
      now: beforeEvent
    });

    expect(schedule.purchases[0]).toMatchObject({
      key: 'pack-0',
      affordable: true,
      elapsedDays: 8,
      dateIso: '2026-08-19',
      balanceBefore: 9600,
      balanceAfter: 600
    });
    expect(schedule.purchases[1]).toMatchObject({
      key: `ship-${secondShipOffer.id}`,
      affordable: false,
      elapsedDays: null,
      dateIso: null,
      balanceBefore: null,
      balanceAfter: null
    });
    expect(schedule.spentTokens).toBe(9000);
    expect(schedule.unaffordableTokens).toBe(secondShipOffer.tokenCost);
  });

  it('uses the same dates for full-week and total-day pacing', () => {
    const weekly = schedulePurchases({
      battlesPerDay: 5,
      paceMode: 'perWeek',
      daysPerWeek: 7,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      now: beforeEvent
    });
    const total = schedulePurchases({
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: earningDays,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      now: beforeEvent
    });

    expect(weekly.purchases[0].elapsedDays).toBe(8);
    expect(weekly.purchases[0].dateIso).toBe(total.purchases[0].dateIso);
  });

  it('uses the same scheduled date as the matching timeline point', () => {
    const input: ProjectionInput = {
      battlesPerDay: 5,
      paceMode: 'total',
      totalDays: 60,
      coal: 0,
      steel: 0,
      researchPoints: 0,
      doubloonPackUpdates: packUpdates(1),
      selectedShipIds: [firstShipOffer.id],
      now: beforeEvent
    };
    const purchase = schedulePurchases(input).purchases[0];
    const timelinePoint = projectTokenTimeline(input).find(
      (point) =>
        point.dateIso === purchase.dateIso &&
        point.playDaysElapsed === purchase.elapsedDays &&
        point.cumulativeTokens === purchase.balanceAfter
    );

    expect(timelinePoint).toMatchObject({
      dateIso: purchase.dateIso,
      playDaysElapsed: purchase.elapsedDays,
      cumulativeTokens: purchase.balanceAfter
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
    doubloonPackUpdates: [],
    now: beforeEvent
  };

  it('shows resource conversions as an upfront jump from zero', () => {
    const timeline = projectTokenTimeline({ ...baseInput, coal: 50000 });

    expect(timeline[0]).toEqual({
      dateIso: '2026-08-11',
      playDaysElapsed: 0,
      cumulativeTokens: 0
    });
    expect(timeline[1]).toEqual({
      dateIso: '2026-08-12',
      playDaysElapsed: 0,
      cumulativeTokens: 15000
    });
  });

  it('starts from the existing balance and carries it through the projection', () => {
    const input = {
      ...baseInput,
      startingTokens: 12500,
      coal: 5000
    };
    const timeline = projectTokenTimeline(input);

    expect(timeline[0]).toEqual({
      dateIso: '2026-08-11',
      playDaysElapsed: 0,
      cumulativeTokens: 12500
    });
    expect(timeline[1]).toEqual({
      dateIso: '2026-08-12',
      playDaysElapsed: 0,
      cumulativeTokens: 14000
    });
    expect(timeline.at(-1)?.cumulativeTokens).toBe(
      projectHolidayConvoy(input).projectedTokens
    );
  });

  it('ends on the last event day matching the headline projection', () => {
    const inputs: ProjectionInput[] = [
      baseInput,
      { ...baseInput, paceMode: 'total', totalDays: 120 },
      { ...baseInput, coal: 50000, doubloonPackUpdates: packUpdates(1) },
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

  it('dips when scheduled purchases are made', () => {
    const input: ProjectionInput = {
      ...baseInput,
      coal: 50000,
      doubloonPackUpdates: packUpdates(2)
    };
    const [firstPack, secondPack] = schedulePurchases(input).purchases;
    const timeline = projectTokenTimeline(input);
    const preConversion = timeline[0];
    const dayZero = timeline[1];
    const firstPackPoints = timeline.filter(
      (point) => point.dateIso === firstPack.dateIso
    );
    const secondPackPoints = timeline.filter(
      (point) => point.dateIso === secondPack.dateIso
    );

    expect(preConversion.cumulativeTokens).toBe(0);
    expect(dayZero.cumulativeTokens).toBe(15000);
    expect(firstPackPoints.map((point) => point.cumulativeTokens)).toEqual([
      firstPack.balanceBefore,
      firstPack.balanceAfter
    ]);
    expect(secondPackPoints.map((point) => point.cumulativeTokens)).toEqual([
      secondPack.balanceBefore,
      secondPack.balanceAfter
    ]);
    expect(secondPackPoints.at(-1)).toMatchObject({
      dateIso: secondPack.dateIso,
      cumulativeTokens: secondPack.balanceAfter
    });
  });

  it('draws the shared ship plan purchases as drops through their marker balances', () => {
    const input: ProjectionInput = {
      battlesPerDay: 3,
      paceMode: 'perWeek',
      daysPerWeek: 5,
      totalDays: earningDays,
      coal: 450000,
      steel: 5000,
      researchPoints: 0,
      doubloonPackUpdates: [],
      selectedShipIds: [exactSharedPlanFirstShipOffer.id, firstShipOffer.id],
      now: beforeEvent
    };
    const schedule = schedulePurchases(input);
    const timeline = projectTokenTimeline(input, { sampleEveryDays: 1 });
    const firstPurchase = schedule.purchases[0];
    const secondPurchase = schedule.purchases[1];

    expect(firstPurchase).toMatchObject({
      key: `ship-${exactSharedPlanFirstShipOffer.id}`,
      elapsedDays: 0,
      dateIso: '2026-08-12',
      balanceBefore: 150000,
      balanceAfter: 10000
    });
    expect(secondPurchase).toMatchObject({
      key: `ship-${firstShipOffer.id}`,
      elapsedDays: 100,
      dateIso: '2026-11-19',
      balanceBefore: 60400,
      balanceAfter: 400
    });
    expect(timeline[0]).toMatchObject({
      dateIso: '2026-08-11',
      playDaysElapsed: 0,
      cumulativeTokens: 0
    });
    expect(
      timeline
        .filter(
          (point) =>
            point.dateIso === firstPurchase.dateIso &&
            point.playDaysElapsed === firstPurchase.elapsedDays
        )
        .map((point) => point.cumulativeTokens)
    ).toEqual([150000, firstPurchase.balanceAfter]);
    expect(
      timeline
        .filter((point) => point.dateIso === secondPurchase.dateIso)
        .map((point) => point.cumulativeTokens)
    ).toEqual([secondPurchase.balanceBefore, secondPurchase.balanceAfter]);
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

  it('shows scheduled purchases as drops instead of starting after spending', () => {
    const input: ProjectionInput = {
      ...baseInput,
      coal: 50000,
      doubloonPackUpdates: packUpdates(2)
    };
    const firstPurchase = schedulePurchases(input).purchases[0];
    const timeline = projectTokenTimeline(input);
    const firstPurchasePoints = timeline.filter(
      (point) => point.dateIso === firstPurchase.dateIso
    );

    expect(timeline[0].cumulativeTokens).toBe(0);
    expect(timeline[1].cumulativeTokens).toBe(15000);
    expect(firstPurchasePoints.map((point) => point.cumulativeTokens)).toEqual([
      firstPurchase.balanceBefore,
      firstPurchase.balanceAfter
    ]);
    expect(timeline.at(-1)?.cumulativeTokens).toBe(
      projectHolidayConvoy(input).projectedTokens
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
