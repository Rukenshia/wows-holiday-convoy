<script lang="ts">
  import { slide } from 'svelte/transition';
  import { createGoalPulse } from './goal-pulse.svelte';
  import { formatNumber } from '$lib/calculator/format';
  import { planColor, type Plan } from '$lib/plans/model';

  let {
    dock,
    watch,
    plan,
    goalCost,
    grossTokens,
    gap,
    covered
  }: {
    dock: HTMLElement | undefined;
    watch: HTMLElement | undefined;
    plan: Plan;
    goalCost: number;
    grossTokens: number;
    gap: number;
    covered: boolean;
  } = $props();

  let trackerVisible = $state(true);

  function updateTrackerVisibility(): void {
    if (watch === undefined) {
      return;
    }

    const rect = watch.getBoundingClientRect();
    trackerVisible = rect.bottom > 0 && rect.top < window.innerHeight;
  }

  $effect(() => {
    void watch;
    updateTrackerVisibility();
  });

  let progressPercent = $derived(
    goalCost > 0 ? Math.min(100, Math.round((grossTokens / goalCost) * 100)) : 0
  );

  const pulse = createGoalPulse(() => ({
    tokens: grossTokens,
    goal: goalCost
  }));

  function scrollToDock(): void {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    dock?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start'
    });
  }
</script>

<svelte:window
  onscroll={updateTrackerVisibility}
  onresize={updateTrackerVisibility}
/>

{#if goalCost > 0 && !trackerVisible}
  <div
    class="fixed inset-x-0 top-0 z-20 hidden items-center gap-4 border-b border-cyan-200/30 bg-cyan-950/95 px-6 py-2.5 backdrop-blur lg:flex"
    transition:slide={{ duration: 150 }}
  >
    <span
      class="h-2.5 w-2.5 shrink-0 rounded-full"
      style={`background-color: ${planColor(plan)};`}
    ></span>
    <span
      class="heading max-w-40 truncate text-sm font-semibold uppercase text-cyan-50"
    >
      {plan.name}
    </span>
    <div
      class="h-2 max-w-64 flex-1 overflow-hidden rounded-full bg-slate-950/60"
    >
      <div
        class={`h-full ${covered ? 'bg-teal-300' : 'bg-amber-300'}`}
        style={`width: ${progressPercent}%`}
      ></div>
    </div>
    {#key pulse.key}
      <span
        class={`text-sm tabular-nums text-cyan-50/80 ${pulse.key > 0 ? 'goal-pulse' : ''}`}
      >
        <span class="font-semibold text-white">{formatNumber(grossTokens)}</span
        >
        / {formatNumber(goalCost)}
      </span>
    {/key}
    {#if covered}
      <span
        class="heading shrink-0 border border-teal-200/40 bg-teal-200/15 px-2 py-1 text-xs font-semibold uppercase text-teal-100"
      >
        Goal covered
      </span>
    {:else}
      <span
        class="heading shrink-0 border border-amber-200/40 bg-amber-200/15 px-2 py-1 text-xs font-semibold uppercase text-amber-100"
      >
        {formatNumber(gap)} short
      </span>
    {/if}
    <button
      type="button"
      class="heading ml-auto shrink-0 border border-cyan-100/25 bg-cyan-200/15 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25"
      onclick={scrollToDock}
    >
      View plan ↓
    </button>
  </div>
{/if}

<style>
  @keyframes goal-pulse {
    0% {
      color: #fff;
      text-shadow: 0 0 14px rgba(165, 243, 252, 0.8);
      transform: scale(1.04);
    }

    100% {
      text-shadow: 0 0 0 rgba(165, 243, 252, 0);
      transform: scale(1);
    }
  }

  .goal-pulse {
    display: inline-block;
    animation: goal-pulse 0.6s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .goal-pulse {
      animation: none;
    }
  }
</style>
