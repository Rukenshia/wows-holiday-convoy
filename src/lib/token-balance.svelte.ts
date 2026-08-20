import { browser } from '$app/environment';
import { clampWholeNumber } from '$lib/calculator/tokens';

export const TOKEN_BALANCE_STORAGE_KEY =
  'wows-holiday-convoy:current-token-balance';

export function sanitizeTokenBalance(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }

  return clampWholeNumber(value, 0, Number.MAX_SAFE_INTEGER);
}

export function parseStoredTokenBalance(raw: string | null): number {
  if (raw === null) {
    return 0;
  }

  try {
    return sanitizeTokenBalance(JSON.parse(raw));
  } catch {
    return 0;
  }
}

class TokenBalanceStore {
  currentTokens = $state(0);
  loaded = $state(false);

  load(): void {
    if (!browser) {
      return;
    }

    this.currentTokens = parseStoredTokenBalance(
      localStorage.getItem(TOKEN_BALANCE_STORAGE_KEY)
    );
    this.loaded = true;
  }

  persist(): void {
    if (!browser || !this.loaded) {
      return;
    }

    try {
      localStorage.setItem(
        TOKEN_BALANCE_STORAGE_KEY,
        JSON.stringify(sanitizeTokenBalance(this.currentTokens))
      );
    } catch {
      // Storage may be unavailable; the balance still works for this session.
    }
  }
}

export const tokenBalanceStore = new TokenBalanceStore();
