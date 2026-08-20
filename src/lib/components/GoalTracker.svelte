<script lang="ts">
  import { onMount } from 'svelte';
  import { createGoalPulse } from './goal-pulse.svelte';
  import type { ResourceKind } from '$lib/calculator/event';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import {
    buildGapRecommendations,
    type ConversionOption,
    type PlayMoreRecommendation
  } from '$lib/calculator/recommendations';
  import { resourceGuideUrls } from '$lib/calculator/resource-guides';
  import {
    readDisclosureOpen,
    writeDisclosureOpen
  } from '$lib/persistent-ui-state';
  import { planStore } from '$lib/plans/store.svelte';
  import { tokenBalanceStore } from '$lib/token-balance.svelte';

  const recommendationsDisclosureKey = 'goal-tracker:recommendations';

  const resourceLabels: Record<ResourceKind, string> = {
    coal: 'coal',
    steel: 'steel',
    researchPoints: 'research points'
  };

  let summary = $derived(
    buildGapRecommendations(
      planStore.active,
      undefined,
      tokenBalanceStore.currentTokens
    )
  );
  let recommendationsOpen = $state(false);
  let disclosureReady = $state(false);
  let hasGoals = $derived(summary.goalCost > 0);
  let covered = $derived(hasGoals && summary.gap === 0);
  let progressPercent = $derived(
    hasGoals
      ? Math.min(
          100,
          Math.round((summary.projection.grossTokens / summary.goalCost) * 100)
        )
      : 0
  );

  const pulse = createGoalPulse(() => ({
    tokens: summary.projection.grossTokens,
    goal: summary.goalCost
  }));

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

  function playMoreLabel(recommendation: PlayMoreRecommendation): string {
    if (recommendation.kind === 'battleTier') {
      const battles =
        recommendation.targetDailyBattles === undefined
          ? ''
          : recommendation.targetDailyBattles >= 5
            ? '5+'
            : `${recommendation.targetDailyBattles}`;
      return `Play ${battles} battles/day`;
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

  const resourceGuides = (
    ['coal', 'steel', 'researchPoints'] as ResourceKind[]
  ).map((resource) => ({
    label: `How to earn ${resourceLabels[resource]}`,
    href: resourceGuideUrls[resource]
  }));

  function saveRecommendationsOpen(event: Event): void {
    if (!disclosureReady) {
      return;
    }

    writeDisclosureOpen(
      recommendationsDisclosureKey,
      (event.currentTarget as HTMLDetailsElement).open
    );
  }

  onMount(() => {
    recommendationsOpen = readDisclosureOpen(
      recommendationsDisclosureKey,
      recommendationsOpen
    );
    disclosureReady = true;
  });
</script>

<section class="border-b border-white/15 pb-4">
  <div class="flex items-start justify-between gap-3">
    <div class="min-w-0">
      <div class="heading text-sm font-semibold uppercase text-cyan-50/75">
        Goal tracker
      </div>
      {#if hasGoals}
        {#key pulse.key}
          <div
            class={`mt-1 text-2xl font-bold text-white ${pulse.key > 0 ? 'goal-pulse' : ''}`}
          >
            {formatNumber(summary.projection.grossTokens)}
            <span class="text-base text-cyan-50/45"
              >/ {formatNumber(summary.goalCost)}</span
            >
          </div>
        {/key}
      {:else}
        <p class="mt-2 text-sm text-cyan-50/65">
          Pick what you want to buy above.
        </p>
      {/if}
    </div>
    {#if hasGoals && !covered}
      <span
        class="shrink-0 border px-2 py-1 text-xs font-semibold uppercase border-amber-200/40 bg-amber-200/15 text-amber-100"
      >
        not enough
      </span>
    {/if}
  </div>

  {#if hasGoals}
    <div
      class="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-950/50"
    >
      <div
        class={`h-full ${covered ? 'bg-teal-300' : 'bg-amber-300'}`}
        style={`width: ${progressPercent}%`}
      ></div>
    </div>
    <div class="mt-2 text-xs text-cyan-50/70">
      {#if covered}
        Additional tokens will be turned into credits after the event ends.
      {:else}
        {formatNumber(summary.gap)} tokens short.
      {/if}
    </div>
  {/if}

  {#if hasGoals && summary.gap > 0}
    <details
      class="pending-recommendations mt-4"
      bind:open={recommendationsOpen}
      ontoggle={saveRecommendationsOpen}
    >
      <summary
        class="recommendation-summary heading relative cursor-pointer bg-amber-950/35 px-3 py-2 pr-8 text-sm font-semibold uppercase text-cyan-50/75 outline outline-1 -outline-offset-1 outline-amber-300/25 transition hover:text-cyan-50"
      >
        Show Recommendations
      </summary>

      <section class="mt-3 space-y-3">
        {#if summary.playMore !== null}
          <div
            class="bg-amber-950/35 p-3 outline outline-1 -outline-offset-1 outline-amber-300/25"
          >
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
                class="heading shrink-0 border border-amber-300/35 bg-amber-300/15 px-3 py-1.5 text-xs font-semibold uppercase text-amber-50 transition hover:bg-amber-300/25"
                onclick={() => applyPlayMore(summary.playMore!)}
              >
                Apply
              </button>
            </div>
          </div>
        {/if}

        {#if summary.conversion !== null}
          <div
            class="bg-amber-950/35 p-3 outline outline-1 -outline-offset-1 outline-amber-300/25"
          >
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
                      class="heading border border-amber-300/35 bg-amber-300/15 px-2.5 py-1.5 text-xs font-semibold uppercase text-amber-50 transition hover:bg-amber-300/25 disabled:cursor-not-allowed disabled:opacity-40"
                      onclick={() => applyConversionOption(option)}
                      disabled={option.additionalAmount <= 0}
                    >
                      Apply
                    </button>
                  </div>
                {/each}
              </div>
            {:else}
              {#if summary.conversion.mix.length > 0}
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
                  class="heading mt-3 border border-amber-300/35 bg-amber-300/15 px-3 py-1.5 text-xs font-semibold uppercase text-amber-50 transition hover:bg-amber-300/25"
                  onclick={applyConversionMix}
                >
                  Apply
                </button>
              {:else if summary.conversion.options.length === 0}
                <p class="mt-2 text-sm text-amber-100/90">
                  You don't own enough resources for additional conversions.
                </p>
              {/if}

              {#if !summary.conversion.closesGap && summary.conversion.options.length === 0}
                <div
                  class="mt-3 border-t border-amber-300/20 pt-3 text-xs text-cyan-50/60"
                >
                  These guides show how to stock up on more resources:
                </div>
                <!-- eslint-disable svelte/no-navigation-without-resolve -->
                <ul class="mt-2 space-y-1.5 text-sm">
                  {#each resourceGuides as guide (guide.href)}
                    <li>
                      <a
                        href={guide.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="font-semibold text-amber-100 underline decoration-amber-300/40 underline-offset-2 transition hover:text-amber-50 hover:decoration-amber-200/60"
                      >
                        {guide.label}
                      </a>
                    </li>
                  {/each}
                </ul>
                <!-- eslint-enable svelte/no-navigation-without-resolve -->
              {/if}

              {#if summary.conversion.options.length > 0}
                <div
                  class="mt-3 border-t border-amber-300/20 pt-3 text-xs text-cyan-50/60"
                >
                  If you have resources you haven't entered above, one of these
                  covers the rest:
                </div>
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
                        class="heading border border-amber-300/35 bg-amber-300/15 px-2.5 py-1.5 text-xs font-semibold uppercase text-amber-50 transition hover:bg-amber-300/25 disabled:cursor-not-allowed disabled:opacity-40"
                        onclick={() => applyConversionOption(option)}
                        disabled={option.additionalAmount <= 0}
                      >
                        Apply
                      </button>
                    </div>
                  {/each}
                </div>
              {/if}
            {/if}
          </div>
        {/if}
      </section>
    </details>
  {/if}
</section>

<style>
  @keyframes goal-pulse {
    0% {
      color: #fff;
      text-shadow: 0 0 14px rgba(165, 243, 252, 0.8);
      transform: scale(1.02);
    }

    100% {
      text-shadow: 0 0 0 rgba(165, 243, 252, 0);
      transform: scale(1);
    }
  }

  .goal-pulse {
    transform-origin: left center;
    animation: goal-pulse 0.6s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .goal-pulse {
      animation: none;
    }
  }

  @keyframes recommendations-soft-pulse {
    0%,
    100% {
      background-color: rgba(120, 53, 15, 0.35);
      box-shadow: 0 0 0 0 rgba(251, 191, 36, 0);
    }

    50% {
      background-color: rgba(120, 53, 15, 0.48);
      box-shadow:
        0 0 0 1px rgba(252, 211, 77, 0.18),
        0 0 18px rgba(251, 191, 36, 0.12);
    }
  }

  .pending-recommendations:not([open]) > .recommendation-summary {
    animation: recommendations-soft-pulse 2.6s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    .pending-recommendations:not([open]) > .recommendation-summary,
    .pending-recommendations:not([open]) > .recommendation-summary::after {
      animation: none;
    }

    .pending-recommendations:not([open]) > .recommendation-summary::after {
      opacity: 0.85;
      transform: translateY(-50%) scale(0.9);
    }
  }
</style>
