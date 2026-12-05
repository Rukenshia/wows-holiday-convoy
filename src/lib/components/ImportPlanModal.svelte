<script lang="ts">
  import { plannedDoubloonPackUpdates } from '$lib/calculator/doubloon-packs';
  import { formatNumber } from '$lib/calculator/format';
  import {
    projectHolidayConvoy,
    type ScheduledPurchase
  } from '$lib/calculator/tokens';
  import { toProjectionInput, type PlanInputs } from '$lib/plans/model';
  import { shipShopOffers } from '$lib/shop/generated-ship-offers';
  import TokenBreakdownBar from './TokenBreakdownBar.svelte';

  let {
    name,
    inputs,
    startingTokens,
    canAdd,
    onImport,
    onDismiss
  }: {
    name: string;
    inputs: PlanInputs;
    startingTokens: number;
    canAdd: boolean;
    onImport: () => void;
    onDismiss: () => void;
  } = $props();

  let projection = $derived(
    projectHolidayConvoy(toProjectionInput(inputs, startingTokens))
  );
  let scheduledDoubloonPackSpend = $derived(
    scheduledSpend(projection.purchaseSchedule.purchases, 'doubloonPack')
  );
  let scheduledShipSpend = $derived(
    scheduledSpend(projection.purchaseSchedule.purchases, 'ship')
  );
  let battlesLabel = $derived(
    inputs.dailyBattles >= 5 ? '5+' : `${inputs.dailyBattles}`
  );
  let paceLabel = $derived(
    inputs.paceMode === 'perWeek'
      ? `${inputs.daysPerWeek} day${inputs.daysPerWeek === 1 ? '' : 's'}/week`
      : `${formatNumber(inputs.totalDays)} total days`
  );

  let resources = $derived(
    [
      { label: 'Coal', value: inputs.coal },
      { label: 'Steel', value: inputs.steel },
      { label: 'Research points', value: inputs.researchPoints }
    ].filter((resource) => resource.value > 0)
  );

  let selectedShips = $derived(
    shipShopOffers.filter((offer) => inputs.selectedShipIds.includes(offer.id))
  );

  let plannedPacks = $derived(
    plannedDoubloonPackUpdates(inputs.doubloonPackChoices)
  );

  let hasSpending = $derived(
    plannedPacks.length > 0 || selectedShips.length > 0
  );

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
</script>

<div class="fixed inset-0 z-40 flex items-center justify-center p-4">
  <button
    type="button"
    class="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
    onclick={onDismiss}
    aria-label="Dismiss shared plan"
  ></button>
  <div
    class="relative max-h-[85vh] w-full max-w-lg overflow-y-auto border border-white/20 bg-slate-900 p-5 sm:p-7"
  >
    <span class="heading text-lg font-bold uppercase text-white">
      Import shared plan?
    </span>
    <p class="mt-2 text-sm text-cyan-50/65">
      Someone shared the plan <span class="font-semibold text-white"
        >{name}</span
      > with you.
    </p>

    <div class="mt-4 grid grid-cols-3 gap-3">
      <div class="border border-white/15 bg-slate-950/40 p-3 text-center">
        <div class="text-lg font-bold text-white">
          {formatNumber(projection.projectedTokens)}
        </div>
        <div class="mt-0.5 text-xs uppercase text-cyan-50/60">
          Projected tokens
        </div>
      </div>
      <div class="border border-white/15 bg-slate-950/40 p-3 text-center">
        <div class="text-lg font-bold text-white">{battlesLabel}</div>
        <div class="mt-0.5 text-xs uppercase text-cyan-50/60">Battles/day</div>
      </div>
      <div class="border border-white/15 bg-slate-950/40 p-3 text-center">
        <div class="text-lg font-bold text-white">
          {formatNumber(projection.effectivePlayDays)}
        </div>
        <div class="mt-0.5 text-xs uppercase text-cyan-50/60">Play days</div>
      </div>
    </div>

    <p class="mt-3 text-sm text-cyan-50/65">
      Playing <span class="font-semibold text-white">{paceLabel}</span>
      {#if resources.length > 0}
        · converting
        <span class="font-semibold text-white">
          {resources
            .map(
              (resource) =>
                `${formatNumber(resource.value)} ${resource.label.toLowerCase()}`
            )
            .join(', ')}
        </span>
      {/if}
    </p>

    {#if hasSpending}
      <div class="mt-3 space-y-1 text-sm text-cyan-50/65">
        {#if plannedPacks.length > 0}
          <div class="flex items-start justify-between gap-3">
            <span>Doubloon packs</span>
            <span class="text-right font-semibold text-white"
              >{plannedPacks
                .map((update) => `Update ${update}`)
                .join(', ')}</span
            >
          </div>
        {/if}
        {#if selectedShips.length > 0}
          <div class="flex items-start justify-between gap-3">
            <span>Ships</span>
            <span class="text-right font-semibold text-white">
              {selectedShips.map((ship) => ship.name).join(', ')}
            </span>
          </div>
        {/if}
      </div>
    {/if}

    <div class="mt-4 border-t border-white/15 pt-4">
      <TokenBreakdownBar
        startingTokens={projection.startingTokens}
        missionTokens={projection.missionTokens}
        resourceTokens={projection.resourceTokens}
        doubloonPackCost={scheduledDoubloonPackSpend}
        shipPurchaseCost={scheduledShipSpend}
        net={projection.projectedTokens}
        netLabel="Projected tokens"
      />
      <div
        class="mt-3 flex items-center justify-between text-sm text-cyan-50/70"
      >
        <span>Credits if unused</span>
        <span class="font-semibold text-white">
          {formatNumber(projection.leftoverCredits)}
        </span>
      </div>
    </div>

    {#if !canAdd}
      <p class="mt-3 text-sm font-semibold text-amber-200">
        Delete a plan to make room before importing.
      </p>
    {/if}

    <div class="mt-5 flex justify-end gap-2">
      <button
        type="button"
        class="heading border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/75 transition hover:bg-white/10"
        onclick={onDismiss}
      >
        Dismiss
      </button>
      <button
        type="button"
        class="heading border border-cyan-100/25 bg-cyan-200 px-3 py-1.5 text-xs font-semibold uppercase text-slate-950 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
        onclick={onImport}
        disabled={!canAdd}
      >
        Import
      </button>
    </div>
  </div>
</div>
