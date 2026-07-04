<script lang="ts">
  import CurrencyInput from './CurrencyInput.svelte';
  import { formatNumber } from '$lib/calculator/format';

  let {
    id,
    icon,
    label,
    unit,
    inputLabel,
    help,
    tokenCost,
    max,
    step = 1,
    value = $bindable(0)
  }: {
    id: string;
    icon?: string;
    label: string;
    unit: string;
    inputLabel: string;
    help: string;
    tokenCost: number;
    max?: number;
    step?: number;
    value: number;
  } = $props();

  let tokensSpent = $derived(value * tokenCost);
  let conversionRate = $derived(
    `${formatNumber(tokenCost)} tokens per ${unit}`
  );
</script>

<div
  class="grid gap-4 bg-slate-950/20 px-4 py-4 transition sm:grid-cols-[minmax(11rem,1.1fr)_minmax(9rem,0.8fr)_minmax(13rem,1fr)_minmax(9rem,0.8fr)] sm:items-center sm:px-5"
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
      Cost
    </span>
    <div class="text-sm font-semibold text-cyan-50">{conversionRate}</div>
    <div class="mt-1 hidden text-xs text-cyan-50/55 sm:block">{help}</div>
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
      {max}
      hideLabel
    />
  </div>

  <div>
    <span
      class="heading mb-1 block text-xs font-semibold uppercase text-cyan-100/55 sm:hidden"
    >
      Tokens
    </span>
    <span class="text-lg font-bold text-cyan-100">
      {formatNumber(tokensSpent)}
    </span>
  </div>
</div>
