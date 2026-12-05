<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Box from './Box.svelte';
  import ComparisonChart, { type ChartSeries } from './ComparisonChart.svelte';
  import GoalTracker from './GoalTracker.svelte';
  import Modal from './Modal.svelte';
  import PlanCard from './PlanCard.svelte';
  import ProjectionSummary from './ProjectionSummary.svelte';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import {
    type ProjectionResult,
    type ScheduledPurchase,
    type TimelinePoint
  } from '$lib/calculator/tokens';
  import { readStringState, writeStringState } from '$lib/persistent-ui-state';
  import { planColor } from '$lib/plans/model';
  import { projections } from '$lib/plans/projections.svelte';
  import { planStore } from '$lib/plans/store.svelte';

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

  let comparisons = $derived(projections.all);

  let activeProjection = $derived(projections.active.projection);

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

  // Timelines are the expensive part, so they are only built while a chart is
  // actually on screen.
  let series = $derived.by((): ChartSeries[] => {
    if (dockTab !== 'chart' && !chartOpen) {
      return [];
    }

    return comparisons.map(({ plan, input, projection }) => {
      const timeline = projections.timeline(input);
      return {
        id: plan.id,
        name: plan.name,
        color: planColor(plan),
        points: timeline,
        markers: chartMarkers(projection, timeline)
      };
    });
  });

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

  onMount(() => {
    selectedTab = readStringState<DockTab>(
      dockTabStorageKey,
      selectedTab,
      dockTabOptions
    );
    tabStateReady = true;
  });

  onDestroy(() => {
    clearTimeout(confirmingClearTimeout);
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
        <ProjectionSummary projection={activeProjection} />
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
  <Modal
    title="Compare plans"
    onClose={() => (chartOpen = false)}
    width="max-w-3xl"
  >
    <div class="mt-4">
      <ComparisonChart {series} />
    </div>
  </Modal>
{/if}
