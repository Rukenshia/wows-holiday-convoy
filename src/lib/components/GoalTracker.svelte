<script lang="ts">
  import type { ResourceKind } from '$lib/calculator/event';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import {
    buildGapRecommendations,
    type ConversionOption,
    type PlayMoreRecommendation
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

  const resourceGuides = [
    {
      label: 'How to earn coal',
      href: 'https://worldofwarships.eu/en/news/game-guides/pocket-guide-coal/'
    },
    {
      label: 'How to earn steel',
      href: 'https://worldofwarships.eu/en/news/game-guides/pocket-guide-steel/'
    },
    {
      label: 'How to earn research points',
      href: 'https://worldofwarships.eu/en/news/game-guides/research-bureau-unique-rewards/'
    }
  ];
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
    <details class="pending-recommendations mt-4">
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
                        class="font-semibold text-cyan-200 underline decoration-cyan-200/40 underline-offset-2 transition hover:text-cyan-100"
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

  @keyframes recommendations-dot-pulse {
    0%,
    100% {
      opacity: 0.55;
      transform: translateY(-50%) scale(0.75);
    }

    50% {
      opacity: 1;
      transform: translateY(-50%) scale(1);
    }
  }

  .pending-recommendations:not([open]) > .recommendation-summary {
    animation: recommendations-soft-pulse 2.6s ease-in-out infinite;
  }

  .recommendation-summary::after {
    content: '';
    position: absolute;
    top: 50%;
    right: 0.75rem;
    width: 0.45rem;
    height: 0.45rem;
    border-radius: 9999px;
    background: #fcd34d;
    box-shadow: 0 0 0 0.25rem rgba(252, 211, 77, 0.08);
    opacity: 0;
    transform: translateY(-50%) scale(0.75);
  }

  .pending-recommendations:not([open]) > .recommendation-summary::after {
    animation: recommendations-dot-pulse 2.6s ease-in-out infinite;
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
