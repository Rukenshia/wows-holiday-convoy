import { describe, expect, it } from 'vitest';
import { PlanStore } from './store.svelte';
import { MAX_PLANS, type Plan } from './model';

function mustAdd(store: PlanStore): Plan {
  const plan = store.add();
  if (plan === null) {
    throw new Error('expected add() to create a plan');
  }
  return plan;
}

describe('plan store', () => {
  it('seeds a single default plan', () => {
    const store = new PlanStore();

    expect(store.plans).toHaveLength(1);
    expect(store.plans[0].name).toBe('Plan 1');
    expect(store.active).toBe(store.plans[0]);
    expect(store.goal).toEqual({ enabled: false, targetTokens: 54000 });
    expect(store.canDelete).toBe(false);
    expect(store.canAdd).toBe(true);
  });

  it('adds plans with free names and colors up to the limit', () => {
    const store = new PlanStore();
    const second = mustAdd(store);

    expect(second.name).toBe('Plan 2');
    expect(second.colorIndex).toBe(1);
    expect(store.activeId).toBe(second.id);

    while (store.canAdd) {
      store.add();
    }
    expect(store.plans).toHaveLength(MAX_PLANS);
    expect(store.add()).toBeNull();
  });

  it('reuses gaps in plan numbering and colors', () => {
    const store = new PlanStore();
    const second = mustAdd(store);
    mustAdd(store);
    store.remove(second.id);

    const replacement = store.add();
    expect(replacement?.name).toBe('Plan 2');
    expect(replacement?.colorIndex).toBe(1);
  });

  it('duplicates the plan including inputs', () => {
    const store = new PlanStore();
    store.active.coal = 12345;
    const copy = store.duplicate(store.plans[0].id);

    expect(copy?.name).toBe('Plan 1 (copy)');
    expect(copy?.coal).toBe(12345);
    expect(copy).not.toHaveProperty('targetTokens');
    expect(copy?.id).not.toBe(store.plans[0].id);
    expect(store.activeId).toBe(copy?.id);
  });

  it('renames with trimming and ignores empty names', () => {
    const store = new PlanStore();
    const id = store.plans[0].id;

    store.rename(id, '  Grinder  ');
    expect(store.plans[0].name).toBe('Grinder');

    store.rename(id, '   ');
    expect(store.plans[0].name).toBe('Grinder');
  });

  it('never removes the last plan and re-activates a neighbor', () => {
    const store = new PlanStore();
    const first = store.plans[0];
    const second = mustAdd(store);
    const third = mustAdd(store);

    store.setActive(second.id);
    store.remove(second.id);
    expect(store.plans.map((plan) => plan.id)).toEqual([first.id, third.id]);
    expect(store.activeId).toBe(third.id);

    store.remove(third.id);
    expect(store.activeId).toBe(first.id);

    store.remove(first.id);
    expect(store.plans).toHaveLength(1);
  });

  it('ignores setActive for unknown ids', () => {
    const store = new PlanStore();
    const id = store.plans[0].id;

    store.setActive('nope');
    expect(store.activeId).toBe(id);
  });
});
