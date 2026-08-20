<script lang="ts">
  import { onMount } from 'svelte';
  import { slide } from 'svelte/transition';
  import Box from './Box.svelte';
  import ComparisonChart, { type ChartSeries } from './ComparisonChart.svelte';
  import GoalTracker from './GoalTracker.svelte';
  import PlanCard from './PlanCard.svelte';
  import TokenBreakdownBar from './TokenBreakdownBar.svelte';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import {
    projectHolidayConvoy,
    projectTokenTimeline,
    type ProjectionResult,
    type ScheduledPurchase,
    type TimelinePoint
  } from '$lib/calculator/tokens';
  import { readStringState, writeStringState } from '$lib/persistent-ui-state';
  import { planColor, toProjectionInput } from '$lib/plans/model';
  import { planStore } from '$lib/plans/store.svelte';
  import { tokenBalanceStore } from '$lib/token-balance.svelte';

  let {
    onPlanSelected
  }: {
    onPlanSelected?: () => void;
  } = $props();

  type DockTab = 'breakdown' | 'schedule' | 'chart';

  const dockTabStorageKey = 'plan-dock:selected-tab';
  const dockTabOptions = ['breakdown', 'schedule', 'chart'] as const;

  let chartOpen = $state(false);
  let selectedTab = $state<DockTab | null>(null);
  let tabStateReady = $state(false);
  let confirmingClear = $state(false);
  let confirmingClearTimeout: ReturnType<typeof setTimeout> | undefined;

  function clearAllPlans(): void {
    clearTimeout(confirmingClearTimeout);

    if (!confirmingClear) {
      confirmingClear = true;
      // Safari never focuses clicked buttons, so blur alone can't disarm.
      confirmingClearTimeout = setTimeout(
        () => (confirmingClear = false),
        4000
      );
      return;
    }

    planStore.clear();
    confirmingClear = false;
  }

  let comparisons = $derived(
    planStore.plans.map((plan) => {
      const input = toProjectionInput(plan, tokenBalanceStore.currentTokens);
      const projection = projectHolidayConvoy(input);
      return {
        plan,
        projection,
        timeline: projectTokenTimeline(input, { sampleEveryDays: 1 })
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
        markers: chartMarkers(projection, timeline)
      })
    )
  );

  let activePurchases = $derived(activeProjection.purchaseSchedule.purchases);
  let hasSchedule = $derived(activePurchases.length > 0);
  let dockTab = $derived<DockTab>(
    selectedTab !== null && (selectedTab !== 'schedule' || hasSchedule)
      ? selectedTab
      : hasSchedule
        ? 'schedule'
        : 'breakdown'
  );
  let dockTabs = $derived<{ id: DockTab; label: string }[]>([
    { id: 'breakdown', label: 'Breakdown' },
    ...(hasSchedule ? [{ id: 'schedule' as DockTab, label: 'Schedule' }] : []),
    { id: 'chart', label: 'Chart' }
  ]);
  let activeDoubloonPackSpend = $derived(
    scheduledSpend(activePurchases, 'doubloonPack')
  );
  let activeShipSpend = $derived(scheduledSpend(activePurchases, 'ship'));

  function purchaseDateLabel(purchase: ScheduledPurchase): string {
    if (purchase.dateIso === null) {
      return '';
    }

    const date = formatShortDate(purchase.dateIso);
    return purchase.dateIsApproximate ? `Approx. ${date}` : date;
  }

  function chartMarkers(
    projection: ProjectionResult,
    timeline: TimelinePoint[]
  ): NonNullable<ChartSeries['markers']> {
    const resourceMarker =
      projection.totalResourceTokens > 0
        ? timeline
            .flatMap((point) =>
              point.playDaysElapsed === 0 &&
              point.cumulativeTokens ===
                projection.startingTokens + projection.totalResourceTokens
                ? [
                    {
                      dateIso: point.dateIso,
                      cumulativeTokens: point.cumulativeTokens,
                      label: 'Resource conversion'
                    }
                  ]
                : []
            )
            .slice(0, 1)
        : [];

    return [
      ...resourceMarker,
      ...projection.purchaseSchedule.purchases.flatMap((purchase) =>
        purchase.affordable &&
        purchase.dateIso !== null &&
        purchase.balanceBefore !== null
          ? [
              {
                dateIso: purchase.dateIso,
                cumulativeTokens: purchase.balanceBefore,
                label: `${purchase.name} · ${purchaseDateLabel(purchase)}`
              }
            ]
          : []
      )
    ];
  }

  function selectDockTab(tab: DockTab): void {
    selectedTab = tab;

    if (tabStateReady) {
      writeStringState(dockTabStorageKey, tab);
    }
  }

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

  onMount(() => {
    selectedTab = readStringState<DockTab>(
      dockTabStorageKey,
      selectedTab,
      dockTabOptions
    );
    tabStateReady = true;
  });
</script>

<Box variant="light" padding="p-4 sm:p-5">
  <GoalTracker />

  <div class="mt-4 space-y-2">
    {#each comparisons as { plan, projection } (plan.id)}
      <PlanCard
        {plan}
        {projection}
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

    <button
      type="button"
      class={`heading w-full px-3 py-2 text-xs font-semibold uppercase transition ${
        confirmingClear
          ? 'border border-red-300/50 bg-red-400/15 text-red-100 hover:bg-red-400/25'
          : 'text-cyan-50/45 hover:text-red-200'
      }`}
      onclick={clearAllPlans}
      onblur={() => (confirmingClear = false)}
    >
      {confirmingClear ? 'Press again to delete all plans' : 'Delete all plans'}
    </button>
  </div>

  <div class="mt-4 border-t border-white/15 pt-3">
    <div
      class="heading flex border border-white/20 text-[0.7rem] font-semibold uppercase tracking-wide"
    >
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          class={`flex-1 px-2 py-1.5 transition ${
            dockTab === tab.id
              ? 'bg-cyan-200 text-slate-950'
              : 'text-cyan-50/70 hover:bg-white/10'
          }`}
          onclick={() => selectDockTab(tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    {#if dockTab === 'breakdown'}
      <div class="mt-3">
        <TokenBreakdownBar
          startingTokens={activeProjection.startingTokens}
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
    {:else if dockTab === 'schedule'}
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
                {purchaseDateLabel(purchase)}
              </span>
            {:else}
              <span class="font-semibold text-amber-200">
                Not by event end
              </span>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
      <button
        type="button"
        class="mt-3 w-full text-left transition hover:opacity-80"
        onclick={() => (chartOpen = true)}
      >
        <ComparisonChart compact {series} />
        <span class="mt-1 block text-center text-xs text-cyan-50/50">
          Tap to expand the chart
        </span>
      </button>
    {/if}
  </div>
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
        <ComparisonChart {series} />
      </div>
    </div>
  </div>
{/if}
