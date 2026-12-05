import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

const {
  readDisclosureOpen,
  readStringState,
  writeDisclosureOpen,
  writeStringState
} = await import('./persistent-ui-state');

const UI_KEY = 'wows-holiday-convoy:ui-state';
const LEGACY_KEY = 'wows-holiday-convoy:disclosure-state';

let values: Map<string, string>;

beforeEach(() => {
  values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    }
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('persisted disclosure state', () => {
  it('falls back when nothing is stored', () => {
    expect(readDisclosureOpen('missing', true)).toBe(true);
    expect(readDisclosureOpen('missing', false)).toBe(false);
  });

  it('round-trips booleans per id', () => {
    writeDisclosureOpen('a', true);
    writeDisclosureOpen('b', false);

    expect(readDisclosureOpen('a', false)).toBe(true);
    expect(readDisclosureOpen('b', true)).toBe(false);
  });

  it('keeps ids independent', () => {
    writeDisclosureOpen('a', true);
    writeDisclosureOpen('b', false);

    expect(readDisclosureOpen('c', false)).toBe(false);
  });

  it('merges legacy state under the current state', () => {
    values.set(LEGACY_KEY, JSON.stringify({ legacy: true, shared: false }));
    values.set(UI_KEY, JSON.stringify({ shared: true }));

    expect(readDisclosureOpen('legacy', false)).toBe(true);
    expect(readDisclosureOpen('shared', false)).toBe(true);
  });

  it('ignores malformed and non-object state', () => {
    values.set(UI_KEY, 'not json');
    expect(readDisclosureOpen('a', true)).toBe(true);

    values.set(UI_KEY, JSON.stringify(['array']));
    expect(readDisclosureOpen('a', true)).toBe(true);

    values.set(UI_KEY, JSON.stringify({ a: 'yes' }));
    expect(readDisclosureOpen('a', true)).toBe(true);
  });

  it('only returns string state from the allowed values', () => {
    writeStringState('tab', 'chart');

    expect(readStringState('tab', 'breakdown', ['breakdown', 'chart'])).toBe(
      'chart'
    );
    expect(readStringState('tab', 'breakdown', ['breakdown', 'schedule'])).toBe(
      'breakdown'
    );
    expect(readStringState('missing', null, ['breakdown'])).toBeNull();
  });

  it('keeps working when storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      }
    });

    expect(() => writeDisclosureOpen('a', true)).not.toThrow();
    expect(readDisclosureOpen('a', false)).toBe(false);
  });
});
