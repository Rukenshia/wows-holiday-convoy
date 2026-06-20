import { describe, expect, it } from 'vitest';
import {
  chunkDateKeys,
  extractBattleSlices,
  getRecentCompleteDateKeys,
  parseWargamingSessionFromUrl
} from './battles';

describe('Wargaming date helpers', () => {
  it('uses complete UTC days ending yesterday', () => {
    expect(
      getRecentCompleteDateKeys(3, new Date('2026-06-20T15:30:00Z'))
    ).toEqual(['20260617', '20260618', '20260619']);
  });

  it('chunks date keys for the Wargaming request limit', () => {
    expect(chunkDateKeys([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('Wargaming auth parsing', () => {
  it('reads the redirected session from query parameters', () => {
    const session = parseWargamingSessionFromUrl(
      new URL(
        'https://example.com/?status=ok&access_token=token&account_id=123&nickname=Captain&expires_at=1780000000'
      )
    );

    expect(session).toEqual({
      accessToken: 'token',
      accountId: 123,
      nickname: 'Captain',
      expiresAt: 1780000000
    });
  });
});

describe('Wargaming battle extraction', () => {
  it('extracts PvP and PvE battle slices from an account-keyed payload', () => {
    expect(
      extractBattleSlices(
        {
          '123': {
            pvp: [
              { date: '20260618', battles: 2 },
              { date: '20260619', battles: '3' }
            ],
            pve: {
              '20260619': { date: '20260619', battles: 1 }
            }
          }
        },
        123
      )
    ).toEqual([
      { date: '20260618', battles: 2 },
      { date: '20260619', battles: '3' },
      { date: '20260619', battles: 1 }
    ]);
  });
});
