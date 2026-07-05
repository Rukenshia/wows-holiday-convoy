<script lang="ts">
  import { holidayConvoyEvent, type ResourceKind } from '$lib/calculator/event';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import {
    buildGapRecommendations,
    type ConversionOption,
    type PlayMoreRecommendation,
    type TrimRecommendation
  } from '$lib/calculator/recommendations';
  import { planStore } from '$lib/plans/store.svelte';

  const resourceLabels: Record<ResourceKind, string> = {
    coal: 'coal',
    steel: 'steel',
    researchPoints: 'research points'
  };

  let summary = $derived(buildGapRecommendations(planStore.active));
  let hasGoals = $derived(summary.goalCost > 0);
  let covered = $derived(hasGoals && summary.gap === 0);
  let spareTokens = $derived(
    hasGoals
      ? Math.max(0, summary.projection.grossTokens - summary.goalCost)
      : 0
  );
  let progressPercent = $derived(
    hasGoals
      ? Math.min(
          100,
          Math.round((summary.projection.grossTokens / summary.goalCost) * 100)
        )
      : 0
  );

  function applyPlayMore(recommendation: PlayMoreRecommendation): void {
    const plan = planStore.active;

    if (
      recommendation.targetDailyBattles !== undefined &&
      recommendation.targetBattleStyle !== undefined
    ) {
      plan.dailyBattles = recommendation.targetDailyBattles;
      plan.battleStyle = recommendation.targetBattleStyle;
    }

    if (recommendation.targetDaysPerWeek !== undefined) {
      plan.paceMode = 'perWeek';
      plan.daysPerWeek = recommendation.targetDaysPerWeek;
    }

    if (recommendation.targetTotalDays !== undefined) {
      plan.paceMode = 'total';
      plan.totalDays = recommendation.targetTotalDays;
    }
  }

  function applyConversionOption(option: ConversionOption): void {
    const plan = planStore.active;
    switch (option.resource) {
      case 'coal':
        plan.coal = option.amount;
        break;
      case 'steel':
        plan.steel = option.amount;
        break;
      case 'researchPoints':
        plan.researchPoints = option.amount;
        break;
    }
  }

  function applyConversionMix(): void {
    const conversion = summary.conversion;
    if (conversion === null) {
      return;
    }

    const plan = planStore.active;
    plan.coal = conversion.setAmounts.coal;
    plan.steel = conversion.setAmounts.steel;
    plan.researchPoints = conversion.setAmounts.researchPoints;
  }

  function applyTrim(recommendation: TrimRecommendation): void {
    const plan = planStore.active;
    const droppedShipIds = new Set(recommendation.droppedShipIds);
    plan.selectedShipIds = plan.selectedShipIds.filter(
      (shipId) => !droppedShipIds.has(shipId)
    );
    plan.doubloonPacks = Math.max(
      0,
      plan.doubloonPacks - recommendation.doubloonPacks
    );
    plan.includeDoubloonPacks = plan.doubloonPacks > 0;
  }

  function playMoreLabel(recommendation: PlayMoreRecommendation): string {
    if (recommendation.kind === 'battleTier') {
      const battles =
        recommendation.targetDailyBattles === undefined
          ? ''
          : recommendation.targetDailyBattles >= 5
            ? '5+'
            : `${recommendation.targetDailyBattles}`;
      return `Switch to ${battles} battles/day`;
    }

    if (recommendation.kind === 'daysPerWeek') {
      return `Play ${recommendation.targetDaysPerWeek} days/week`;
    }

    return `Play ${recommendation.targetTotalDays} total days`;
  }

  function conversionLabel(option: ConversionOption): string {
    const amount = formatNumber(option.additionalAmount);
    const total =
      option.additionalAmount === option.amount
        ? ''
        : ` (${formatNumber(option.amount)} total)`;
    return `${amount} ${resourceLabels[option.resource]}${total}`;
  }

  function conversionStatus(option: ConversionOption): string {
    if (option.closesGap) {
      return `Adds ${formatNumber(option.addedTokens)} tokens`;
    }

    return `Adds ${formatNumber(option.addedTokens)} tokens, ${formatNumber(option.remainingTokens)} still short`;
  }

  function conversionMixLabel(options: ConversionOption[]): string {
    return options.map(conversionLabel).join(' + ');
  }
</script>

<section class="border-b border-white/15 pb-4">
  <div class="flex items-start justify-between gap-3">
    <div class="min-w-0">
      <div class="heading text-sm font-semibold uppercase text-cyan-50/75">
        Goal tracker
      </div>
      {#if hasGoals}
        <div class="mt-1 text-2xl font-bold text-white">
          {formatNumber(summary.projection.grossTokens)}
          <span class="text-base text-cyan-50/45"
            >/ {formatNumber(summary.goalCost)}</span
          >
        </div>
      {:else}
        <p class="mt-2 text-sm text-cyan-50/65">
          Pick what you want to buy above.
        </p>
      {/if}
    </div>
    {#if hasGoals}
      <span
        class={`shrink-0 border px-2 py-1 text-xs font-semibold uppercase ${
          covered
            ? 'border-teal-200/40 bg-teal-200/15 text-teal-100'
            : 'border-amber-200/40 bg-amber-200/15 text-amber-100'
        }`}
      >
        {covered ? 'Covered' : 'Short'}
      </span>
    {/if}
  </div>

  {#if hasGoals}
    <div class="mt-3 h-2 overflow-hidden bg-slate-950/50">
      <div
        class={`h-full ${covered ? 'bg-teal-300' : 'bg-amber-300'}`}
        style={`width: ${progressPercent}%`}
      ></div>
    </div>
    <div class="mt-2 text-sm text-cyan-50/70">
      {#if covered}
        Goal covered, {formatNumber(spareTokens)} spare tokens =
        {formatNumber(spareTokens * holidayConvoyEvent.leftoverCreditRate)}
        credits.
      {:else}
        {formatNumber(summary.gap)} tokens short.
      {/if}
    </div>
  {/if}
</section>

{#if hasGoals && summary.gap > 0}
  <section class="mt-4 space-y-3">
    <div class="heading text-sm font-semibold uppercase text-cyan-50/75">
      Close the gap
    </div>

    {#if summary.playMore !== null}
      <div class="border border-white/15 bg-slate-950/30 p-3">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="font-semibold text-white">
              {playMoreLabel(summary.playMore)}
            </div>
            <div class="mt-1 text-sm text-cyan-50/60">
              Adds {formatNumber(summary.playMore.addedTokens)} tokens
              {#if summary.playMore.lastGoalDateIso !== null}
                · last goal by {formatShortDate(
                  summary.playMore.lastGoalDateIso
                )}
              {/if}
            </div>
          </div>
          <button
            type="button"
            class="heading shrink-0 border border-cyan-200/30 bg-cyan-200/15 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25"
            onclick={() => applyPlayMore(summary.playMore!)}
          >
            Apply
          </button>
        </div>
      </div>
    {/if}

    {#if summary.conversion !== null}
      <div class="border border-white/15 bg-slate-950/30 p-3">
        <div class="font-semibold text-white">Convert resources</div>
        {#if summary.conversion.mode === 'single'}
          <div class="mt-2 space-y-2">
            {#each summary.conversion.options as option (option.resource)}
              <div
                class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm"
              >
                <span class="min-w-0">
                  <span class="block font-semibold text-cyan-50/85">
                    {conversionLabel(option)}
                  </span>
                  <span
                    class={`block text-xs ${option.closesGap ? 'text-cyan-50/55' : 'text-amber-200/90'}`}
                  >
                    {conversionStatus(option)}
                  </span>
                </span>
                <button
                  type="button"
                  class="heading border border-cyan-200/30 bg-cyan-200/15 px-2.5 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25 disabled:cursor-not-allowed disabled:opacity-40"
                  onclick={() => applyConversionOption(option)}
                  disabled={option.additionalAmount <= 0}
                >
                  Apply
                </button>
              </div>
            {/each}
          </div>
        {:else if summary.conversion.mix.length > 0}
          <div class="mt-2 text-sm text-cyan-50/65">
            {conversionMixLabel(summary.conversion.mix)}
          </div>
          {#if !summary.conversion.closesGap}
            <div class="mt-1 text-xs font-semibold text-amber-200">
              Owned resources leave {formatNumber(
                summary.conversion.remainingTokens
              )}
              tokens still short.
            </div>
          {/if}
          <button
            type="button"
            class="heading mt-3 border border-cyan-200/30 bg-cyan-200/15 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25"
            onclick={applyConversionMix}
          >
            Apply
          </button>
        {:else}
          <p class="mt-2 text-sm text-amber-100/90">
            Your owned amounts cannot add usable conversion tokens yet.
          </p>
        {/if}
      </div>
    {/if}

    {#if summary.trim !== null}
      <div class="border border-white/15 bg-slate-950/30 p-3">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="font-semibold text-white">Trim goals</div>
            <div class="mt-1 text-sm text-cyan-50/60">
              Drop
              {summary.trim.droppedItems.map((item) => item.name).join(', ')}
              to save {formatNumber(summary.trim.tokensSaved)} tokens.
            </div>
          </div>
          <button
            type="button"
            class="heading shrink-0 border border-cyan-200/30 bg-cyan-200/15 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25"
            onclick={() => applyTrim(summary.trim!)}
          >
            Apply
          </button>
        </div>
      </div>
    {/if}
  </section>
{/if}
