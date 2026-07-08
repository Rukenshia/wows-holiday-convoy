import type { ResourceKind } from './event';

// External World of Warships guides on how to stockpile each resource.
export const resourceGuideUrls: Record<ResourceKind, string> = {
  coal: 'https://worldofwarships.eu/en/news/game-guides/pocket-guide-coal/',
  steel: 'https://worldofwarships.eu/en/news/game-guides/pocket-guide-steel/',
  researchPoints:
    'https://worldofwarships.eu/en/news/game-guides/research-bureau-unique-rewards/'
};
