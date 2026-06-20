import { describe, expect, it } from 'vitest';
import { earningDays, holidayConvoyEvent } from './event';
import {
  calculateDailyTokens,
  calculateHolidayConvoy,
  calculateMissionTokens,
  calculateResourceTokens
} from './tokens';

describe('holiday convoy event constants', () => {
  it('derives inclusive earning days from August 1 through December 31', () => {
    expect(earningDays).toBe(153);
  });
});

describe('daily mission tokens', () => {
  it('uses the highest reached battle threshold', () => {
    expect(calculateDailyTokens(0)).toBe(0);
    expect(calculateDailyTokens(1)).toBe(300);
    expect(calculateDailyTokens(3)).toBe(700);
    expect(calculateDailyTokens(5)).toBe(1200);
    expect(calculateDailyTokens(9)).toBe(1200);
  });

  it('caps mission days to the hard-coded earning period', () => {
    expect(calculateMissionTokens(5, 999)).toBe(153 * 1200);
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
});
