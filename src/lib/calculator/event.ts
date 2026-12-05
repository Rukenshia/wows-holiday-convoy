import { DAY_MS, isoDateToUtcMs } from '$lib/dates';

export type ResourceKind = 'coal' | 'steel' | 'researchPoints';

/** Display names for resources, for lists and labels. */
export const resourceLabels: Record<ResourceKind, string> = {
  coal: 'Coal',
  steel: 'Steel',
  researchPoints: 'Research points'
};

export interface DailyBattleReward {
  battles: number;
  tokens: number;
}

export interface ResourceConversion {
  resource: ResourceKind;
  resourceAmount: number;
  tokens: number;
  minimumResourceAmount: number;
  maximumResourceAmount?: number;
}

export interface DoubloonPackOffer {
  update: string;
  releaseDate: string;
  releaseDateApproximate: boolean;
}

export const holidayConvoyEvent = {
  earningPeriod: {
    startsOn: '2026-08-12',
    endsOn: '2027-01-31'
  },
  spendingPeriod: {
    endsOn: '2027-02-10'
  },
  dailyBattleRewards: [
    { battles: 1, tokens: 300 },
    { battles: 3, tokens: 700 },
    { battles: 5, tokens: 1200 }
  ] satisfies DailyBattleReward[],
  resourceConversions: {
    steel: {
      resource: 'steel',
      resourceAmount: 1,
      tokens: 3,
      minimumResourceAmount: 500
    },
    researchPoints: {
      resource: 'researchPoints',
      resourceAmount: 2,
      tokens: 3,
      minimumResourceAmount: 1000
    },
    coal: {
      resource: 'coal',
      resourceAmount: 10,
      tokens: 3,
      minimumResourceAmount: 5000,
      maximumResourceAmount: 650000
    }
  } satisfies Record<ResourceKind, ResourceConversion>,
  leftoverCreditRate: 500,
  /** Every pack costs the same; the single source for pack token cost. */
  doubloonPackTokenCost: 9000,
  doubloonPackDoubloons: 3000,
  // Updates ship on Wednesdays, four weeks apart: 15.7 opened the event on
  // Aug 12 and 15.11 arrived Dec 2 (matching the ship offers). The updates in
  // between follow that cadence; some regions get them a day later. 16.0 is a
  // guess until Wargaming announces it.
  doubloonPacks: [
    {
      update: '15.7',
      releaseDate: '2026-08-12',
      releaseDateApproximate: false
    },
    {
      update: '15.8',
      releaseDate: '2026-09-09',
      releaseDateApproximate: true
    },
    {
      update: '15.9',
      releaseDate: '2026-10-07',
      releaseDateApproximate: true
    },
    {
      update: '15.10',
      releaseDate: '2026-11-04',
      releaseDateApproximate: true
    },
    {
      update: '15.11',
      releaseDate: '2026-12-02',
      releaseDateApproximate: false
    },
    {
      update: '16.0',
      releaseDate: '2027-01-13',
      releaseDateApproximate: true
    }
  ] satisfies DoubloonPackOffer[]
} as const;

function getEarningDays({
  startsOn,
  endsOn
}: {
  startsOn: string;
  endsOn: string;
}): number {
  const start = isoDateToUtcMs(startsOn);
  const end = isoDateToUtcMs(endsOn);

  return Math.floor((end - start) / DAY_MS) + 1;
}

export const earningDays = getEarningDays(holidayConvoyEvent.earningPeriod);
