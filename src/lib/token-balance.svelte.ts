import { browser } from '$app/environment';
import { clampWholeNumber } from '$lib/calculator/tokens';
import { readStorage, writeStorage } from '$lib/storage';

const TOKEN_BALANCE_STORAGE_KEY = 'wows-holiday-convoy:current-token-balance';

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
      readStorage(TOKEN_BALANCE_STORAGE_KEY)
    );
    this.loaded = true;
  }

  persist(): void {
    if (!browser || !this.loaded) {
      return;
    }

    writeStorage(
      TOKEN_BALANCE_STORAGE_KEY,
      JSON.stringify(sanitizeTokenBalance(this.currentTokens))
    );
  }
}

export const tokenBalanceStore = new TokenBalanceStore();
