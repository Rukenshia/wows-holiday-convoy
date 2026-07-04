<script lang="ts">
  import { formatNumber } from '$lib/calculator/format';
  import type { GoalProjection } from '$lib/calculator/tokens';

  let {
    goal,
    targetTokens,
    paceMode,
    effectivePlayDays
  }: {
    goal: GoalProjection;
    targetTokens: number;
    paceMode: 'perWeek' | 'total';
    effectivePlayDays: number;
  } = $props();

  const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });

  function formatReachDate(iso: string): string {
    const [year, month, day] = iso.split('-').map(Number);
    return dateFormat.format(Date.UTC(year, month - 1, day));
  }

  let theme = $derived(
    goal.status === 'short'
      ? {
          box: 'border-amber-300/35 bg-amber-950/30',
          label: 'text-amber-100/80',
          accent: 'text-amber-100'
        }
      : goal.status === 'covered'
        ? {
            box: 'border-emerald-300/30 bg-emerald-950/25',
            label: 'text-emerald-100/80',
            accent: 'text-emerald-100'
          }
        : {
            box: 'border-cyan-200/30 bg-cyan-200/10',
            label: 'text-cyan-100/80',
            accent: 'text-cyan-100'
          }
  );

  let weeksLabel = $derived(
    goal.weeksNeeded >= 10
      ? `${Math.round(goal.weeksNeeded)}`
      : goal.weeksNeeded.toFixed(1)
  );
</script>

<div class={`border px-4 py-4 ${theme.box}`}>
  <div class={`heading text-xs font-semibold uppercase ${theme.label}`}>
    {#if goal.status === 'covered'}
      Goal already covered
    {:else if goal.status === 'short'}
      Goal out of reach
    {:else}
      On track for your goal
    {/if}
  </div>

  <div class="mt-2 text-base font-semibold text-white">
    {#if goal.status === 'covered'}
      Your resources already cover {formatNumber(targetTokens)} tokens — every battle
      is a bonus.
    {:else if goal.status === 'short'}
      You'll finish {formatNumber(goal.shortfallTokens)} short of {formatNumber(
        targetTokens
      )} at this pace.
    {:else if paceMode === 'perWeek' && goal.reachDateIso !== null}
      Reach {formatNumber(targetTokens)} around
      <span class={theme.accent}>{formatReachDate(goal.reachDateIso)}</span>
    {:else}
      Reach {formatNumber(targetTokens)} after
      <span class={theme.accent}>{formatNumber(goal.playDaysNeeded)}</span> play-days.
    {/if}
  </div>

  {#if goal.status === 'reachable'}
    <div class="mt-1 text-sm text-cyan-50/65">
      {#if paceMode === 'perWeek'}
        About {weeksLabel} weeks ({formatNumber(goal.playDaysNeeded)} play-days){#if goal.surplusTokens > 0}
          · +{formatNumber(goal.surplusTokens)} extra by event end{/if}
      {:else}
        {formatNumber(goal.playDaysNeeded)} of your {formatNumber(
          effectivePlayDays
        )} play-days{#if goal.surplusTokens > 0}
          · +{formatNumber(goal.surplusTokens)} extra by event end{/if}
      {/if}
    </div>
  {:else if goal.status === 'short'}
    <div class="mt-1 text-sm text-amber-100/70">
      Play more days, turn on resources, or lower the target.
    </div>
  {/if}
</div>
