import { describe, expect, it } from 'vitest';
import {
  parseStoredTokenBalance,
  sanitizeTokenBalance
} from './token-balance.svelte';

describe('current token balance persistence', () => {
  it('rounds and clamps stored balances', () => {
    expect(sanitizeTokenBalance(1234.9)).toBe(1234);
    expect(sanitizeTokenBalance(-50)).toBe(0);
    expect(sanitizeTokenBalance(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('parses valid stored balances and rejects malformed values', () => {
    expect(parseStoredTokenBalance('12500')).toBe(12500);
    expect(parseStoredTokenBalance('"12500"')).toBe(0);
    expect(parseStoredTokenBalance('not json')).toBe(0);
    expect(parseStoredTokenBalance(null)).toBe(0);
  });
});
