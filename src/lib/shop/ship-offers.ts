export interface ConfiguredShipOffer {
  shipId: number;
  tokenCost: number;
}

// Temporary examples to prove the shop flow. Replace these IDs and prices with
// the actual Holiday Convoy shop offers once they are known.
export const configuredShipOffers = [
  { shipId: 3248404240, tokenCost: 12000 },
  { shipId: 3256759600, tokenCost: 18000 }
] satisfies ConfiguredShipOffer[];
