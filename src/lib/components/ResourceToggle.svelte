<script lang="ts">
  import CurrencyInput from './CurrencyInput.svelte';
  import { calculateResourceTokens } from '$lib/calculator/tokens';
  import { formatNumber } from '$lib/calculator/format';
  import type { ResourceConversion } from '$lib/calculator/event';

  let {
    id,
    icon,
    label,
    unit,
    inputLabel,
    help,
    conversion,
    step = 1,
    value = $bindable(0),
    showOwned = false,
    owned = $bindable(0),
    ownedLabel = 'You own',
    ownedHelp = 'Optional; improves recommendations.'
  }: {
    id: string;
    icon?: string;
    label: string;
    unit: string;
    inputLabel: string;
    help: string;
    conversion: ResourceConversion;
    step?: number;
    value: number;
    showOwned?: boolean;
    owned?: number;
    ownedLabel?: string;
    ownedHelp?: string;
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
</script>

<div
  class={`grid gap-4 bg-slate-950/20 px-4 py-4 transition sm:items-center sm:px-5 ${
    showOwned
      ? 'sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,0.8fr)_minmax(11rem,1fr)_minmax(11rem,1fr)_minmax(8rem,0.7fr)]'
      : 'sm:grid-cols-[minmax(11rem,1.1fr)_minmax(9rem,0.8fr)_minmax(13rem,1fr)_minmax(9rem,0.8fr)]'
  }`}
>
  <div class="min-w-0">
    <span
      class="heading flex items-center gap-2 font-semibold uppercase text-cyan-50"
    >
      {#if icon}
        <img src={icon} alt="" class="h-5 w-5 object-contain" />
      {/if}
      {label}
    </span>
    <span class="mt-1 block text-sm text-cyan-50/60 sm:hidden">{help}</span>
  </div>

  <div>
    <span
      class="heading mb-1 block text-xs font-semibold uppercase text-cyan-100/55 sm:hidden"
    >
      Rate
    </span>
    <div class="text-sm font-semibold text-cyan-50">{conversionRate}</div>
    <div class="mt-1 text-xs text-cyan-50/55">{conversionLimit}</div>
  </div>

  <div>
    <span
      class="heading mb-1 block text-xs font-semibold uppercase text-cyan-100/55 sm:hidden"
    >
      Amount
    </span>
    <CurrencyInput
      {id}
      label={inputLabel}
      bind:value
      min={0}
      {step}
      max={conversion.maximumResourceAmount}
      hideLabel
    />
  </div>

  {#if showOwned}
    <div>
      <span
        class="heading mb-1 block text-xs font-semibold uppercase text-cyan-100/55 sm:hidden"
      >
        You own
      </span>
      <CurrencyInput
        id={`${id}-owned`}
        label={ownedLabel}
        bind:value={owned}
        min={0}
        {step}
        help={ownedHelp}
        hideLabel
      />
    </div>
  {/if}

  <div>
    <span
      class="heading mb-1 block text-xs font-semibold uppercase text-cyan-100/55 sm:hidden"
    >
      Tokens
    </span>
    {#if belowMinimum}
      <span class="text-sm font-semibold text-amber-200">
        Need at least {formatNumber(conversion.minimumResourceAmount)}
        {unit}.
      </span>
    {:else if value > 0}
      <span class="text-lg font-bold text-cyan-100">
        {formatNumber(tokens)}
      </span>
      {#if atCap}
        <span class="mt-1 block text-xs text-cyan-50/55">At the cap</span>
      {/if}
    {:else}
      <span class="text-lg font-bold text-cyan-100"> 0 </span>
    {/if}
  </div>
</div>
