<script lang="ts">
  import CurrencyInput from './CurrencyInput.svelte';
  import { calculateResourceTokens } from '$lib/calculator/tokens';
  import { shortcutValue } from '$lib/calculator/conversion-shortcuts';
  import { formatNumber } from '$lib/calculator/format';
  import { resourceGuideUrls } from '$lib/calculator/resource-guides';
  import type { ResourceConversion } from '$lib/calculator/event';

  const shortcuts: (number | 'max')[] = [25, 50, 75, 'max'];

  let {
    id,
    icon,
    label,
    unit,
    inputLabel,
    conversion,
    value = $bindable(0),
    showOwned = false,
    owned = $bindable(null),
    ownedLabel = 'You own'
  }: {
    id: string;
    icon?: string;
    label: string;
    unit: string;
    inputLabel: string;
    conversion: ResourceConversion;
    value: number;
    showOwned?: boolean;
    owned?: number | null;
    ownedLabel?: string;
  } = $props();

  let tokens = $derived(calculateResourceTokens(value, conversion));
  let belowMinimum = $derived(
    value > 0 && value < conversion.minimumResourceAmount
  );
  let atCap = $derived(
    conversion.maximumResourceAmount !== undefined &&
      value >= conversion.maximumResourceAmount
  );
  let conversionRate = $derived(
    `${formatNumber(conversion.resourceAmount)} ${unit} = ${formatNumber(conversion.tokens)} tokens`
  );
  let conversionLimit = $derived(
    conversion.maximumResourceAmount === undefined
      ? `Minimum ${formatNumber(conversion.minimumResourceAmount)} ${unit}`
      : `Minimum ${formatNumber(conversion.minimumResourceAmount)} ${unit} · cap ${formatNumber(conversion.maximumResourceAmount)}`
  );
  let guideHref = $derived(resourceGuideUrls[conversion.resource]);
  let spendMoreThanOwned = $derived(
    showOwned && owned !== null && value > owned
  );
  let shortcutsEnabled = $derived(owned !== null && owned > 0);
  // Rightmost chip whose computed value matches the current convert value, so
  // that when clamping collapses several chips onto the same amount only the
  // last one highlights. -1 when nothing matches or chips are disabled.
  let activeShortcut = $derived.by(() => {
    if (!shortcutsEnabled || owned === null) {
      return -1;
    }
    for (let index = shortcuts.length - 1; index >= 0; index -= 1) {
      if (shortcutValue(owned, shortcuts[index], conversion) === value) {
        return index;
      }
    }
    return -1;
  });
  let remaining = $derived(
    showOwned && owned !== null && owned > 0 && value > 0 && value <= owned
      ? owned - value
      : null
  );

  function applyShortcut(pct: number | 'max'): void {
    if (owned === null || owned <= 0) {
      return;
    }
    value = shortcutValue(owned, pct, conversion);
  }
</script>

<div class="bg-slate-950/20 px-4 py-4 transition sm:px-6 sm:py-5">
  <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
    <div class="min-w-0">
      <span
        class="heading flex items-center gap-2 font-semibold uppercase text-cyan-50"
      >
        {#if icon}
          <img src={icon} alt="" class="h-5 w-5 object-contain" />
        {/if}
        {label}
      </span>
      <span class="mt-1 block text-sm font-semibold text-cyan-50/85">
        {conversionRate}
      </span>
      <span
        class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-cyan-50/55"
      >
        <span>{conversionLimit}</span>
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a
          href={guideHref}
          target="_blank"
          rel="noopener noreferrer"
          class="text-cyan-50/40 underline decoration-cyan-50/15 underline-offset-2 transition hover:text-cyan-100/80 hover:decoration-cyan-100/30"
        >
          How to earn {unit}
        </a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
      </span>
    </div>

    <div class="ml-auto text-right">
      {#if belowMinimum}
        <span class="block max-w-44 text-sm font-semibold text-amber-200">
          Need at least {formatNumber(conversion.minimumResourceAmount)}
          {unit}.
        </span>
      {:else}
        <span
          class={`block text-2xl font-bold tabular-nums ${value > 0 ? 'text-cyan-100' : 'text-cyan-100/40'}`}
        >
          {formatNumber(tokens)}
        </span>
        <span
          class="heading block text-[0.65rem] font-semibold uppercase tracking-wide text-cyan-50/45"
        >
          Tokens
        </span>
        {#if atCap}
          <span class="mt-0.5 block text-xs text-amber-200/90">
            At the cap
          </span>
        {/if}
      {/if}
    </div>
  </div>

  <div
    class={`mt-4 grid grid-cols-1 gap-3 ${showOwned ? 'sm:grid-cols-2' : ''}`}
  >
    {#if showOwned}
      <div>
        <div
          class="heading mb-1.5 flex min-h-[1.75rem] items-center text-xs font-semibold uppercase text-cyan-100/55"
        >
          {ownedLabel}
        </div>
        <CurrencyInput
          id={`${id}-owned`}
          label={ownedLabel}
          bind:value={owned}
          min={0}
          nullable
          placeholder="Optional"
          hideLabel
        />
      </div>
    {/if}

    <div>
      <div
        class="heading mb-1.5 flex min-h-[1.75rem] flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-semibold uppercase text-cyan-100/55"
      >
        <span>Convert</span>
        {#if showOwned}
          <span class="flex gap-1">
            {#each shortcuts as pct, index (index)}
              <button
                type="button"
                class={`heading border px-2.5 py-1.5 text-[0.65rem] font-semibold uppercase tracking-wide transition sm:px-2 sm:py-1 ${
                  activeShortcut === index
                    ? 'border-cyan-200 bg-cyan-200 text-slate-950'
                    : 'border-white/20 text-cyan-50/70 hover:bg-white/10'
                } ${shortcutsEnabled ? '' : 'cursor-not-allowed opacity-30'}`}
                onclick={() => applyShortcut(pct)}
                disabled={!shortcutsEnabled}
              >
                {pct === 'max' ? 'Max' : `${pct}%`}
              </button>
            {/each}
          </span>
        {/if}
      </div>
      <CurrencyInput
        {id}
        label={inputLabel}
        bind:value
        min={0}
        max={conversion.maximumResourceAmount}
        hideLabel
      />
      {#if spendMoreThanOwned}
        <span class="mt-1 block text-xs text-amber-200/90">
          Converting more {unit} than you own.
        </span>
      {:else if remaining !== null}
        <span class="mt-1 block text-xs text-cyan-50/55">
          {formatNumber(remaining)}
          {unit} remaining
        </span>
      {/if}
    </div>
  </div>
</div>
