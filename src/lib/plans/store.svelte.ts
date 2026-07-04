import { browser } from '$app/environment';
import {
  createPlan,
  createPlanId,
  defaultPlanInputs,
  defaultTokenGoal,
  MAX_PLANS,
  nextColorIndex,
  parseStoredPlans,
  PLANS_STORAGE_KEY,
  serializePlans,
  type Plan,
  type TokenGoal
} from './model';

export class PlanStore {
  plans = $state<Plan[]>([createPlan('Plan 1', 0, defaultPlanInputs())]);
  activeId = $state<string>(this.plans[0].id);
  goal = $state<TokenGoal>(defaultTokenGoal());
  loaded = $state(false);

  get active(): Plan {
    return (
      this.plans.find((plan) => plan.id === this.activeId) ?? this.plans[0]
    );
  }

  get canAdd(): boolean {
    return this.plans.length < MAX_PLANS;
  }

  get canDelete(): boolean {
    return this.plans.length > 1;
  }

  setActive(id: string): void {
    if (this.plans.some((plan) => plan.id === id)) {
      this.activeId = id;
    }
  }

  add(): Plan | null {
    if (!this.canAdd) {
      return null;
    }

    const plan = createPlan(
      this.nextPlanName(),
      nextColorIndex(this.plans),
      defaultPlanInputs()
    );
    this.plans.push(plan);
    this.activeId = plan.id;
    return plan;
  }

  duplicate(id: string): Plan | null {
    const source = this.plans.find((plan) => plan.id === id);
    if (source === undefined || !this.canAdd) {
      return null;
    }

    const copy: Plan = {
      ...$state.snapshot(source),
      id: createPlanId(),
      name: `${source.name} (copy)`,
      colorIndex: nextColorIndex(this.plans)
    };
    this.plans.push(copy);
    this.activeId = copy.id;
    return copy;
  }

  rename(id: string, name: string): void {
    const plan = this.plans.find((candidate) => candidate.id === id);
    const trimmed = name.trim();
    if (plan !== undefined && trimmed !== '') {
      plan.name = trimmed;
    }
  }

  remove(id: string): void {
    if (!this.canDelete) {
      return;
    }

    const index = this.plans.findIndex((plan) => plan.id === id);
    if (index === -1) {
      return;
    }

    this.plans.splice(index, 1);
    if (this.activeId === id) {
      this.activeId = this.plans[Math.min(index, this.plans.length - 1)].id;
    }
  }

  load(): void {
    if (!browser) {
      return;
    }

    const stored = parseStoredPlans(localStorage.getItem(PLANS_STORAGE_KEY));
    if (stored !== null) {
      this.plans = stored.plans;
      this.activeId = stored.activeId;
      this.goal = stored.goal;
    } else {
      // Refresh the prerender-time seed so totalDays reflects today.
      this.plans = [createPlan('Plan 1', 0, defaultPlanInputs())];
      this.activeId = this.plans[0].id;
      this.goal = defaultTokenGoal();
    }
    this.loaded = true;
  }

  persist(): void {
    if (!browser || !this.loaded) {
      return;
    }

    try {
      localStorage.setItem(
        PLANS_STORAGE_KEY,
        serializePlans(
          $state.snapshot(this.plans),
          this.activeId,
          $state.snapshot(this.goal)
        )
      );
    } catch {
      // Storage may be unavailable (private mode, quota); calculator still works.
    }
  }

  private nextPlanName(): string {
    const names = this.plans.map((plan) => plan.name);
    for (let n = 1; n <= MAX_PLANS + 1; n += 1) {
      if (!names.includes(`Plan ${n}`)) {
        return `Plan ${n}`;
      }
    }

    return `Plan ${this.plans.length + 1}`;
  }
}

export const planStore = new PlanStore();
