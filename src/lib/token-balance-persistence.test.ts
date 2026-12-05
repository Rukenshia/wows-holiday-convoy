import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

const { parseStoredTokenBalance, tokenBalanceStore } =
  await import('./token-balance.svelte');

let values: Map<string, string>;

beforeEach(() => {
  values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    }
  });
  tokenBalanceStore.currentTokens = 0;
  tokenBalanceStore.loaded = false;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('token balance store persistence', () => {
  it('does not write before load() has run', () => {
    tokenBalanceStore.currentTokens = 500;
    tokenBalanceStore.persist();

    expect(values.size).toBe(0);
  });

  it('round-trips the balance through storage', () => {
    tokenBalanceStore.load();
    tokenBalanceStore.currentTokens = 12500;
    tokenBalanceStore.persist();

    tokenBalanceStore.currentTokens = 0;
    tokenBalanceStore.load();

    expect(tokenBalanceStore.currentTokens).toBe(12500);
  });

  it('stores a sanitized value', () => {
    tokenBalanceStore.load();
    tokenBalanceStore.currentTokens = 1234.9;
    tokenBalanceStore.persist();

    const stored = [...values.values()][0];
    expect(parseStoredTokenBalance(stored)).toBe(1234);
  });
});
