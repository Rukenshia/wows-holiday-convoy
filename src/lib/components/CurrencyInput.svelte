<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    id,
    label,
    value = $bindable(0),
    step = 1,
    min = 0,
    max,
    icon,
    iconAlt = '',
    help,
    hint,
    hideLabel = false
  }: {
    id: string;
    label: string;
    value: number;
    step?: number;
    min?: number;
    max?: number;
    icon?: string;
    iconAlt?: string;
    help?: string;
    hint?: Snippet;
    hideLabel?: boolean;
  } = $props();

  function clamp(next: number): number {
    let result = next;
    if (typeof min === 'number') {
      result = Math.max(min, result);
    }
    if (typeof max === 'number') {
      result = Math.min(max, result);
    }
    return result;
  }

  let atMin = $derived(typeof min === 'number' && value <= min);
  let atMax = $derived(typeof max === 'number' && value >= max);

  function decrement(): void {
    value = clamp((value || 0) - step);
  }

  function increment(): void {
    value = clamp((value || 0) + step);
  }
</script>

<label for={id} class="block">
  <span
    class={`heading mb-2 flex items-center gap-2 text-sm font-semibold uppercase text-cyan-100/80 ${hideLabel ? 'sr-only' : ''}`}
  >
    {#if icon}
      <img src={icon} alt={iconAlt} class="h-5 w-5 object-contain" />
    {/if}
    {label}
  </span>
  <div class="flex">
    <button
      type="button"
      class="flex w-12 shrink-0 items-center justify-center border border-r-0 border-white/20 bg-slate-950/45 text-xl font-bold text-cyan-50 transition hover:bg-slate-950/70 disabled:cursor-not-allowed disabled:opacity-35"
      onclick={decrement}
      disabled={atMin}
      aria-label={`Decrease ${label}`}
      tabindex="-1"
    >
      &minus;
    </button>
    <input
      {id}
      type="number"
      bind:value
      {step}
      {min}
      {max}
      inputmode="numeric"
      class="w-full min-w-0 border-y border-white/20 bg-slate-950/45 px-3 py-3 text-center text-lg font-semibold text-white outline-none transition focus:border-cyan-200/80 focus:bg-slate-950/65"
    />
    <button
      type="button"
      class="flex w-12 shrink-0 items-center justify-center border border-l-0 border-white/20 bg-slate-950/45 text-xl font-bold text-cyan-50 transition hover:bg-slate-950/70 disabled:cursor-not-allowed disabled:opacity-35"
      onclick={increment}
      disabled={atMax}
      aria-label={`Increase ${label}`}
      tabindex="-1"
    >
      +
    </button>
  </div>
  {#if hint}
    <span class="mt-2 block text-sm font-semibold text-cyan-200/85"
      >{@render hint()}</span
    >
  {/if}
  {#if help}
    <span class="mt-1 block text-sm text-cyan-50/55">{help}</span>
  {/if}
</label>
