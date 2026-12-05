import { describe, expect, it } from 'vitest';
import {
  doubloonPackAvailability,
  doubloonPackWindows,
  isDoubloonPackUpdate,
  migrateLegacyDoubloonPackCount,
  plannedDoubloonPackUpdates,
  purchasableDoubloonPackUpdates
} from './doubloon-packs';
import { holidayConvoyEvent } from './event';
import { isoDateBefore } from '$lib/dates';

const firstPack = doubloonPackWindows[0];
const secondPack = doubloonPackWindows[1];
const lastPack = doubloonPackWindows[doubloonPackWindows.length - 1];

describe('doubloon pack windows', () => {
  it('opens with its update and closes the day before the next one', () => {
    expect(firstPack.opensOn).toBe(
      holidayConvoyEvent.doubloonPacks[0].releaseDate
    );
    expect(firstPack.closesOn).toBe(isoDateBefore(secondPack.opensOn));
    expect(lastPack.closesOn).toBe(holidayConvoyEvent.spendingPeriod.endsOn);
  });

  it('prices every pack from the single event constant', () => {
    for (const pack of doubloonPackWindows) {
      expect(pack.tokenCost).toBe(holidayConvoyEvent.doubloonPackTokenCost);
    }
  });

  it('keeps release dates in ascending order', () => {
    for (let index = 1; index < doubloonPackWindows.length; index += 1) {
      expect(
        doubloonPackWindows[index].opensOn >
          doubloonPackWindows[index - 1].opensOn
      ).toBe(true);
    }
  });
});

describe('doubloon pack availability', () => {
  it('treats both window ends as inclusive', () => {
    expect(
      doubloonPackAvailability(
        firstPack,
        new Date(`${firstPack.opensOn}T00:00:00Z`)
      )
    ).toBe('available');
    expect(
      doubloonPackAvailability(
        firstPack,
        new Date(`${firstPack.closesOn}T23:59:59Z`)
      )
    ).toBe('available');
  });

  it('is upcoming before the window and expired after it', () => {
    expect(
      doubloonPackAvailability(firstPack, new Date('2026-08-11T12:00:00Z'))
    ).toBe('upcoming');
    expect(
      doubloonPackAvailability(
        firstPack,
        new Date(`${firstPack.closesOn}T12:00:00Z`)
      )
    ).toBe('available');
    expect(
      doubloonPackAvailability(lastPack, new Date('2027-02-11T12:00:00Z'))
    ).toBe('expired');
  });
});

describe('doubloon pack choices', () => {
  it('recognises only configured updates', () => {
    expect(isDoubloonPackUpdate(firstPack.update)).toBe(true);
    expect(isDoubloonPackUpdate('99.9')).toBe(false);
    expect(isDoubloonPackUpdate(42)).toBe(false);
  });

  it('lists planned packs in release order', () => {
    expect(
      plannedDoubloonPackUpdates({
        [lastPack.update]: 'planned',
        [firstPack.update]: 'planned',
        [secondPack.update]: 'bought'
      })
    ).toEqual([firstPack.update, lastPack.update]);
  });

  it('drops expired packs from purchasable updates', () => {
    const midEvent = new Date('2026-12-05T12:00:00Z');

    expect(
      purchasableDoubloonPackUpdates(
        [firstPack.update, secondPack.update, lastPack.update],
        midEvent
      )
    ).toEqual([lastPack.update]);
  });

  it('ignores unknown updates', () => {
    expect(purchasableDoubloonPackUpdates(['99.9'], new Date())).toEqual([]);
  });

  it('migrates a legacy count onto the packs still on offer', () => {
    const midEvent = new Date('2026-12-05T12:00:00Z');
    const choices = migrateLegacyDoubloonPackCount(2, midEvent);
    const stillOnOffer = doubloonPackWindows.filter(
      (pack) => doubloonPackAvailability(pack, midEvent) !== 'expired'
    );

    expect(Object.keys(choices)).toEqual(
      stillOnOffer.slice(0, 2).map((pack) => pack.update)
    );
    expect(Object.values(choices).every((choice) => choice === 'planned')).toBe(
      true
    );
  });

  it('migrates a legacy count of zero or less to no packs', () => {
    expect(migrateLegacyDoubloonPackCount(0, new Date())).toEqual({});
    expect(migrateLegacyDoubloonPackCount(-3, new Date())).toEqual({});
  });
});
