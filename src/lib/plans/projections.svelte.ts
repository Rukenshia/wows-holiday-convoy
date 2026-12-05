import {
  projectHolidayConvoy,
  projectTokenTimeline,
  type ProjectionInput,
  type ProjectionResult,
  type TimelinePoint
} from '$lib/calculator/tokens';
import { currentTime } from '$lib/current-time.svelte';
import { tokenBalanceStore } from '$lib/token-balance.svelte';
import { toProjectionInput, type Plan } from './model';
import { planStore } from './store.svelte';

export interface PlanProjection {
  plan: Plan;
  input: ProjectionInput;
  projection: ProjectionResult;
}

/**
 * The single place plan inputs are projected, so the page, the dock and the
 * goal tracker cannot drift apart or recompute the same numbers.
 */
class Projections {
  all = $derived<PlanProjection[]>(
    planStore.plans.map((plan) => {
      const input: ProjectionInput = {
        ...toProjectionInput(plan, tokenBalanceStore.currentTokens),
        now: currentTime.now
      };
      return { plan, input, projection: projectHolidayConvoy(input) };
    })
  );

  active = $derived(
    this.all.find(({ plan }) => plan.id === planStore.activeId) ?? this.all[0]
  );

  /** Daily timeline for charting; only call this when a chart is on screen. */
  timeline(input: ProjectionInput): TimelinePoint[] {
    return projectTokenTimeline(input, { sampleEveryDays: 1 });
  }
}

export const projections = new Projections();
