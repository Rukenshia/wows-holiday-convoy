<script lang="ts">
  import Box from './Box.svelte';
  import Title from './Title.svelte';
  import ComparisonChart, {
    type ChartSeries,
    type GoalLine
  } from './ComparisonChart.svelte';
  import ComparisonTable, {
    type ComparisonEntry
  } from './ComparisonTable.svelte';
  import {
    projectHolidayConvoy,
    projectTokenTimeline
  } from '$lib/calculator/tokens';
  import { planColor, toProjectionInput } from '$lib/plans/model';
  import { planStore } from '$lib/plans/store.svelte';

  let comparisons = $derived(
    planStore.plans.map((plan) => {
      const input = toProjectionInput(plan);
      return {
        plan,
        projection: projectHolidayConvoy(input),
        timeline: projectTokenTimeline(input, { sampleEveryDays: 1 })
      };
    })
  );

  let series = $derived(
    comparisons.map(
      ({ plan, timeline }): ChartSeries => ({
        id: plan.id,
        name: plan.name,
        color: planColor(plan),
        points: timeline
      })
    )
  );

  let goalLines = $derived.by(() => {
    const lines: GoalLine[] = [];
    for (const { plan } of comparisons) {
      if (!plan.includeGoal) {
        continue;
      }
      if (lines.some((line) => line.value === plan.targetTokens)) {
        continue;
      }
      lines.push({
        value: plan.targetTokens,
        label: `${plan.name} goal`,
        color: planColor(plan)
      });
    }
    return lines;
  });

  let entries = $derived(
    comparisons.map(
      ({ plan, projection }): ComparisonEntry => ({
        id: plan.id,
        name: plan.name,
        color: planColor(plan),
        battlesPerDay: plan.dailyBattles,
        effectivePlayDays: projection.effectivePlayDays,
        projectedTokens: projection.projectedTokens,
        goal:
          plan.includeGoal && projection.goal !== null
            ? {
                status: projection.goal.status,
                targetTokens: plan.targetTokens,
                reachDateIso: projection.goal.reachDateIso,
                shortfallTokens: projection.goal.shortfallTokens
              }
            : null,
        leftoverCredits: projection.leftoverCredits
      })
    )
  );
</script>

{#if planStore.plans.length >= 2}
  <Box variant="dark" padding="p-5 sm:p-7">
    <Title size="text-2xl sm:text-3xl">
      Compare Plans
      {#snippet subtitle()}
        Cumulative projected tokens over the event for each plan.
      {/snippet}
    </Title>

    <div class="mt-6">
      <ComparisonChart {series} {goalLines} />
    </div>

    <div class="mt-6 border-t border-white/15 pt-6">
      <ComparisonTable {entries} />
    </div>
  </Box>
{/if}
