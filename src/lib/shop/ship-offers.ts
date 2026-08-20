export interface ConfiguredShipOffer {
  id: number;
  name: string;
  nation?: string;
  tier: number;
  type?: string;
  rarity: 'Rare' | 'Epic' | 'Legendary';
  tokenCost: number;
  availableUpdate: string;
  image?: string;
  releaseDate?: string;
  shipId?: number;
}

export const configuredShipOffers = [
  {
    id: 1507001,
    name: "Bismarck '41",
    nation: 'GER',
    tier: 8,
    type: 'Battleship',
    rarity: 'Rare',
    tokenCost: 60000,
    availableUpdate: '15.7',
    shipId: 3552524080
  },
  {
    id: 1507002,
    name: 'Yimeng',
    nation: 'PAZ',
    tier: 9,
    type: 'Battleship',
    rarity: 'Rare',
    tokenCost: 84000,
    availableUpdate: '15.7',
    shipId: 3540989136
  },
  {
    id: 1507003,
    name: 'Messina',
    nation: 'ITA',
    tier: 9,
    type: 'Cruiser',
    rarity: 'Rare',
    tokenCost: 84000,
    availableUpdate: '15.7',
    shipId: 3530471152
  },
  {
    id: 1507004,
    name: 'Independencia',
    nation: 'PAM',
    tier: 10,
    type: 'Aircraft Carrier',
    rarity: 'Rare',
    tokenCost: 140000,
    availableUpdate: '15.7',
    shipId: 3550459216
  },
  {
    id: 1507005,
    name: 'Prins van Oranje',
    nation: 'NED',
    tier: 10,
    type: 'Cruiser',
    rarity: 'Rare',
    tokenCost: 140000,
    availableUpdate: '15.7',
    shipId: 3550394128
  },
  {
    id: 1507006,
    name: 'Georg Hoffmann',
    nation: 'GER',
    tier: 10,
    type: 'Destroyer',
    rarity: 'Rare',
    tokenCost: 140000,
    availableUpdate: '15.7',
    shipId: 3550361392
  },
  {
    id: 1507007,
    name: 'Kitakami',
    nation: 'JAP',
    tier: 10,
    type: 'Cruiser',
    rarity: 'Legendary',
    tokenCost: 540000,
    availableUpdate: '15.7',
    shipId: 3655251664
  },
  {
    id: 1511001,
    name: 'New Jersey',
    nation: 'USA',
    tier: 10,
    type: 'Battleship',
    rarity: 'Epic',
    tokenCost: 400000,
    availableUpdate: '15.11',
    image: '/ships/NewJersey.png',
    releaseDate: '2026-12-02'
  },
  {
    id: 1511002,
    name: 'Rodina',
    nation: undefined,
    tier: 10,
    type: undefined,
    rarity: 'Rare',
    tokenCost: 140000,
    availableUpdate: '15.11',
    releaseDate: '2026-12-02'
  },
  {
    id: 1511003,
    name: 'Tōgasa',
    nation: 'JAP',
    tier: 10,
    type: 'Battleship',
    rarity: 'Rare',
    tokenCost: 140000,
    availableUpdate: '15.11',
    image: '/ships/Togasa.png',
    releaseDate: '2026-12-02'
  },
  {
    id: 1511004,
    name: 'Latouche-Tréville',
    nation: 'FRA',
    tier: 10,
    type: 'Cruiser',
    rarity: 'Rare',
    tokenCost: 140000,
    availableUpdate: '15.11',
    image: '/ships/Latouche.png',
    releaseDate: '2026-12-02'
  }
] satisfies ConfiguredShipOffer[];
