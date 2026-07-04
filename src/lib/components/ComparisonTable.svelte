<script module lang="ts">
  import type { GoalStatus } from '$lib/calculator/tokens';

  export interface ComparisonEntry {
    id: string;
    name: string;
    color: string;
    battlesPerDay: number;
    effectivePlayDays: number;
    projectedTokens: number;
    goal: {
      status: GoalStatus;
      targetTokens: number;
      reachDateIso: string | null;
      shortfallTokens: number;
    } | null;
    leftoverCredits: number;
  }
</script>

<script lang="ts">
  import { formatNumber } from '$lib/calculator/format';

  let { entries }: { entries: ComparisonEntry[] } = $props();

  const columns =
    'grid-cols-[minmax(9rem,1.2fr)_minmax(6rem,0.7fr)_minmax(6rem,0.7fr)_minmax(8rem,0.9fr)_minmax(10rem,1.1fr)_minmax(8rem,0.9fr)]';
</script>

<div class="overflow-x-auto border border-white/15">
  <div class="min-w-[44rem]">
    <div
      class={`heading grid ${columns} gap-4 border-b border-white/15 bg-white/[0.04] px-5 py-3 text-xs font-semibold uppercase text-cyan-100/65`}
    >
      <span>Plan</span>
      <span>Battles/day</span>
      <span>Play days</span>
      <span>Projected tokens</span>
      <span>Goal</span>
      <span>Credits if unused</span>
    </div>

    {#each entries as entry (entry.id)}
      <div
        class={`grid ${columns} items-center gap-4 border-t border-white/10 bg-slate-950/20 px-5 py-3 text-sm first:border-t-0`}
      >
        <span class="flex items-center gap-2 font-semibold text-cyan-50">
          <span
            class="h-2.5 w-2.5 shrink-0 rounded-full"
            style={`background-color: ${entry.color};`}
          ></span>
          <span class="truncate">{entry.name}</span>
        </span>
        <span class="text-cyan-50/75">
          {entry.battlesPerDay >= 5 ? '5+' : entry.battlesPerDay}
        </span>
        <span class="text-cyan-50/75">
          {formatNumber(entry.effectivePlayDays)}
        </span>
        <span class="font-bold text-white">
          {formatNumber(entry.projectedTokens)}
        </span>
        {#if entry.goal === null}
          <span class="text-cyan-50/40">&mdash;</span>
        {:else if entry.goal.status === 'covered'}
          <span class="font-semibold text-cyan-100">Covered</span>
        {:else if entry.goal.status === 'reachable'}
          <span class="font-semibold text-cyan-100">
            Reachable{entry.goal.reachDateIso !== null
              ? ` · by ${entry.goal.reachDateIso}`
              : ''}
          </span>
        {:else}
          <span class="font-semibold text-amber-200">
            Short by {formatNumber(entry.goal.shortfallTokens)}
          </span>
        {/if}
        <span class="text-cyan-50/75">
          {formatNumber(entry.leftoverCredits)}
        </span>
      </div>
    {/each}
  </div>
</div>
