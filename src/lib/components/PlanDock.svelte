<script lang="ts">
  import { slide } from 'svelte/transition';
  import Box from './Box.svelte';
  import ComparisonChart, {
    type ChartSeries,
    type GoalLine
  } from './ComparisonChart.svelte';
  import CurrencyInput from './CurrencyInput.svelte';
  import PlanCard from './PlanCard.svelte';
  import TokenBreakdownBar from './TokenBreakdownBar.svelte';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import {
    adviseGoalPace,
    projectHolidayConvoy,
    projectTokenTimeline,
    type ScheduledPurchase
  } from '$lib/calculator/tokens';
  import { planColor, toProjectionInput } from '$lib/plans/model';
  import { planStore } from '$lib/plans/store.svelte';

  let {
    idPrefix = 'dock',
    onPlanSelected
  }: {
    idPrefix?: string;
    onPlanSelected?: () => void;
  } = $props();

  let chartOpen = $state(false);

  let comparisons = $derived(
    planStore.plans.map((plan) => {
      const input = toProjectionInput(plan, planStore.goal);
      const projection = projectHolidayConvoy(input);
      return {
        plan,
        projection,
        timeline: projectTokenTimeline(input, { sampleEveryDays: 1 }),
        advice:
          projection.goal?.status === 'short' ? adviseGoalPace(input) : null
      };
    })
  );

  let activeProjection = $derived(
    comparisons.find(({ plan }) => plan.id === planStore.activeId)
      ?.projection ?? comparisons[0].projection
  );

  let series = $derived(
    comparisons.map(
      ({ plan, projection, timeline }): ChartSeries => ({
        id: plan.id,
        name: plan.name,
        color: planColor(plan),
        points: timeline,
        markers: projection.purchaseSchedule.purchases.flatMap((purchase) =>
          purchase.affordable &&
          purchase.dateIso !== null &&
          purchase.balanceAfter !== null
            ? [
                {
                  dateIso: purchase.dateIso,
                  cumulativeTokens: purchase.balanceAfter,
                  label: `${purchase.name} · ${formatShortDate(purchase.dateIso)}`
                }
              ]
            : []
        )
      })
    )
  );

  let activePurchases = $derived(activeProjection.purchaseSchedule.purchases);
  let activeDoubloonPackSpend = $derived(
    scheduledSpend(activePurchases, 'doubloonPack')
  );
  let activeShipSpend = $derived(scheduledSpend(activePurchases, 'ship'));

  function scheduledSpend(
    purchases: ScheduledPurchase[],
    kind: ScheduledPurchase['kind']
  ): number {
    return purchases.reduce(
      (total, purchase) =>
        purchase.kind === kind && purchase.affordable
          ? total + purchase.tokenCost
          : total,
      0
    );
  }

  let goalLines = $derived.by((): GoalLine[] => {
    if (!planStore.goal.enabled) {
      return [];
    }
    return [
      {
        value: planStore.goal.targetTokens,
        label: 'Token goal',
        color: '#fbbf24'
      }
    ];
  });
</script>

<Box variant="light" padding="p-4 sm:p-5">
  {#if planStore.goal.enabled}
    <div transition:slide={{ duration: 150 }}>
      <div class="flex items-center justify-between">
        <span class="heading text-sm font-semibold uppercase text-cyan-100/85">
          Token goal
        </span>
        <button
          type="button"
          class="heading px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-cyan-50/55 transition hover:bg-white/10 hover:text-cyan-50"
          onclick={() => (planStore.goal.enabled = false)}
        >
          Remove
        </button>
      </div>
      <div class="mt-2">
        <CurrencyInput
          id={`${idPrefix}-target-tokens`}
          label="Target tokens"
          bind:value={planStore.goal.targetTokens}
          min={0}
          step={1000}
          hideLabel
        />
      </div>
    </div>
  {:else}
    <button
      type="button"
      class="heading w-full border border-dashed border-white/25 px-3 py-2.5 text-sm font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10 hover:text-cyan-50"
      onclick={() => (planStore.goal.enabled = true)}
    >
      + Set a token goal
    </button>
  {/if}

  <div class="mt-4 space-y-2">
    {#each comparisons as { plan, projection, advice } (plan.id)}
      <PlanCard
        {plan}
        {projection}
        {advice}
        active={plan.id === planStore.activeId}
        onSelect={onPlanSelected}
      />
    {/each}

    {#if planStore.canAdd}
      <button
        type="button"
        class="heading w-full border border-dashed border-white/25 px-3 py-2 text-sm font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10 hover:text-cyan-50"
        onclick={() => planStore.add()}
      >
        + New plan
      </button>
    {/if}
  </div>

  <details class="mt-4 border-t border-white/15 pt-3">
    <summary
      class="heading cursor-pointer text-sm font-semibold uppercase text-cyan-50/75"
    >
      Token breakdown
    </summary>
    <div class="mt-3">
      <TokenBreakdownBar
        missionTokens={activeProjection.missionTokens}
        resourceTokens={activeProjection.resourceTokens}
        doubloonPackCost={activeDoubloonPackSpend}
        shipPurchaseCost={activeShipSpend}
        net={activeProjection.projectedTokens}
        netLabel="Projected tokens"
      />
      <div
        class="mt-3 flex items-center justify-between text-sm text-cyan-50/70"
      >
        <span>Credits if unused</span>
        <span class="font-semibold text-white">
          {formatNumber(activeProjection.leftoverCredits)}
        </span>
      </div>
    </div>
  </details>

  {#if activePurchases.length > 0}
    <details class="mt-4 border-t border-white/15 pt-3">
      <summary
        class="heading cursor-pointer text-sm font-semibold uppercase text-cyan-50/75"
      >
        Purchase schedule
      </summary>
      <div class="mt-3 space-y-2">
        {#each activePurchases as purchase (purchase.key)}
          <div
            class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm"
          >
            <span class="min-w-0">
              <span class="block truncate font-semibold text-cyan-50/85">
                {purchase.name}
              </span>
              <span class="text-xs text-cyan-50/50">
                {formatNumber(purchase.tokenCost)} tokens
              </span>
            </span>
            {#if purchase.affordable && purchase.dateIso !== null}
              <span class="font-semibold text-teal-200">
                ✓ {formatShortDate(purchase.dateIso)}
              </span>
            {:else}
              <span class="font-semibold text-amber-200">
                Not by event end
              </span>
            {/if}
          </div>
        {/each}
      </div>
    </details>
  {/if}

  <button
    type="button"
    class="mt-4 w-full border-t border-white/15 pt-3 text-left transition hover:opacity-80"
    onclick={() => (chartOpen = true)}
  >
    <ComparisonChart compact {series} {goalLines} />
    <span class="mt-1 block text-center text-xs text-cyan-50/50">
      Tap to expand the chart
    </span>
  </button>
</Box>

{#if chartOpen}
  <div class="fixed inset-0 z-40 flex items-center justify-center p-4">
    <button
      type="button"
      class="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
      onclick={() => (chartOpen = false)}
      aria-label="Close chart"
    ></button>
    <div
      class="relative w-full max-w-3xl border border-white/20 bg-slate-900 p-5 sm:p-7"
      transition:slide={{ duration: 150 }}
    >
      <div class="flex items-center justify-between">
        <span class="heading text-lg font-bold uppercase text-white">
          Compare plans
        </span>
        <button
          type="button"
          class="heading border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/75 transition hover:bg-white/10"
          onclick={() => (chartOpen = false)}
        >
          Close
        </button>
      </div>
      <div class="mt-4">
        <ComparisonChart {series} {goalLines} />
      </div>
    </div>
  </div>
{/if}
