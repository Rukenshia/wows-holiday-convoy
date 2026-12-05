import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

const { PlanStore } = await import('./store.svelte');
const { PLANS_STORAGE_KEY, parseStoredPlans } = await import('./model');

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  throwOnAccess = false;

  get length(): number {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    if (this.throwOnAccess) {
      throw new DOMException('blocked', 'SecurityError');
    }
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.throwOnAccess) {
      throw new DOMException('quota', 'QuotaExceededError');
    }
    this.values.set(key, value);
  }
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('plan store persistence', () => {
  it('does not write before load() has run', () => {
    const store = new PlanStore();
    store.persist();

    expect(storage.getItem(PLANS_STORAGE_KEY)).toBeNull();
  });

  it('round-trips plans and the active id through storage', () => {
    const store = new PlanStore();
    store.load();
    const added = store.add();
    store.active.coal = 5000;
    store.rename(store.active.id, 'Grinder');
    store.persist();

    const restored = new PlanStore();
    restored.load();

    expect(restored.plans.map((plan) => plan.name)).toEqual([
      'Plan 1',
      'Grinder'
    ]);
    expect(restored.activeId).toBe(added?.id);
    expect(restored.active.coal).toBe(5000);
  });

  it('falls back to a fresh plan when storage holds unusable data', () => {
    storage.setItem(PLANS_STORAGE_KEY, '{"version":1,"plans":"nope"}');

    const store = new PlanStore();
    store.load();

    expect(store.plans).toHaveLength(1);
    expect(store.plans[0].name).toBe('Plan 1');
    expect(store.loaded).toBe(true);
  });

  it('keeps working when storage is blocked', () => {
    storage.throwOnAccess = true;

    const store = new PlanStore();
    expect(() => store.load()).not.toThrow();
    expect(() => store.persist()).not.toThrow();
    expect(store.plans).toHaveLength(1);
  });

  it('persists a payload the parser accepts', () => {
    const store = new PlanStore();
    store.load();
    store.persist();

    const raw = storage.getItem(PLANS_STORAGE_KEY);
    expect(parseStoredPlans(raw)).not.toBeNull();
  });
});
