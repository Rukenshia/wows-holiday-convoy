import { browser } from '$app/environment';

const UI_STORAGE_KEY = 'wows-holiday-convoy:ui-state';
const LEGACY_DISCLOSURE_STORAGE_KEY = 'wows-holiday-convoy:disclosure-state';

type UiStateValue = boolean | string;
type UiState = Record<string, UiStateValue>;

function parseUiState(raw: string | null): UiState {
  try {
    const parsed = JSON.parse(raw ?? '{}');
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed)
    ) {
      return {};
    }
    return parsed as UiState;
  } catch {
    return {};
  }
}

function readUiState(): UiState {
  if (!browser) {
    return {};
  }

  return {
    ...parseUiState(localStorage.getItem(LEGACY_DISCLOSURE_STORAGE_KEY)),
    ...parseUiState(localStorage.getItem(UI_STORAGE_KEY))
  };
}

function writeUiStateValue(id: string, value: UiStateValue): void {
  if (!browser) {
    return;
  }

  try {
    const state = readUiState();
    state[id] = value;
    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable; the UI state still works for this session.
  }
}

export function readDisclosureOpen(id: string, fallback: boolean): boolean {
  const value = readUiState()[id];
  return typeof value === 'boolean' ? value : fallback;
}

export function writeDisclosureOpen(id: string, open: boolean): void {
  writeUiStateValue(id, open);
}

export function readStringState<T extends string>(
  id: string,
  fallback: T | null,
  allowedValues: readonly T[]
): T | null {
  const value = readUiState()[id];
  return typeof value === 'string' &&
    (allowedValues as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function writeStringState(id: string, value: string): void {
  writeUiStateValue(id, value);
}
