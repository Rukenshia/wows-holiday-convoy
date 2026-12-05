export type ResourceKind = 'coal' | 'steel' | 'researchPoints';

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

export interface ShipOffer {
  name: string;
  tokenCost: number;
  unlockUpdate?: string;
}

export interface DoubloonPackOffer {
  update: string;
  tokenCost: number;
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
  doubloonPackTokenCost: 9000,
  doubloonPackDoubloons: 3000,
  ships: [] satisfies ShipOffer[],
  // Updates ship on Wednesdays, four weeks apart: 15.7 opened the event on
  // Aug 12 and 15.11 arrived Dec 2 (matching the ship offers). The updates in
  // between follow that cadence; some regions get them a day later. 16.0 is a
  // guess until Wargaming announces it.
  doubloonPacks: [
    {
      update: '15.7',
      tokenCost: 9000,
      releaseDate: '2026-08-12',
      releaseDateApproximate: false
    },
    {
      update: '15.8',
      tokenCost: 9000,
      releaseDate: '2026-09-09',
      releaseDateApproximate: true
    },
    {
      update: '15.9',
      tokenCost: 9000,
      releaseDate: '2026-10-07',
      releaseDateApproximate: true
    },
    {
      update: '15.10',
      tokenCost: 9000,
      releaseDate: '2026-11-04',
      releaseDateApproximate: true
    },
    {
      update: '15.11',
      tokenCost: 9000,
      releaseDate: '2026-12-02',
      releaseDateApproximate: false
    },
    {
      update: '16.0',
      tokenCost: 9000,
      releaseDate: '2027-01-13',
      releaseDateApproximate: true
    }
  ] satisfies DoubloonPackOffer[]
} as const;

export function getEarningDays({
  startsOn,
  endsOn
}: {
  startsOn: string;
  endsOn: string;
}): number {
  const start = Date.UTC(...parseIsoDate(startsOn));
  const end = Date.UTC(...parseIsoDate(endsOn));

  return Math.floor((end - start) / 86_400_000) + 1;
}

function parseIsoDate(value: string): [number, number, number] {
  const [year, month, day] = value.split('-').map(Number);
  return [year, month - 1, day];
}

export const earningDays = getEarningDays(holidayConvoyEvent.earningPeriod);
