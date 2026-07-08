import { planStore } from '$lib/plans/store.svelte';

/**
 * Bumps a key whenever the active plan's projected tokens or goal cost change,
 * so a CSS animation can flash the number. Plan switches don't pulse. Must be
 * called during component initialization.
 */
export function createGoalPulse(read: () => { tokens: number; goal: number }): {
  readonly key: number;
} {
  let pulseKey = $state(0);
  let previous: { planId: string; tokens: number; goal: number } | null = null;

  $effect(() => {
    const planId = planStore.activeId;
    const { tokens, goal } = read();
    if (
      previous !== null &&
      previous.planId === planId &&
      (previous.tokens !== tokens || previous.goal !== goal)
    ) {
      pulseKey += 1;
    }
    previous = { planId, tokens, goal };
  });

  return {
    get key() {
      return pulseKey;
    }
  };
}
