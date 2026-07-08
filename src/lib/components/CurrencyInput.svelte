<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    id,
    label,
    value = $bindable(0),
    min = 0,
    max,
    icon,
    iconAlt = '',
    help,
    hint,
    hideLabel = false,
    nullable = false,
    placeholder
  }: {
    id: string;
    label: string;
    value: number | null;
    min?: number;
    max?: number;
    icon?: string;
    iconAlt?: string;
    help?: string;
    hint?: Snippet;
    hideLabel?: boolean;
    nullable?: boolean;
    placeholder?: string;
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

  function handleBlur(): void {
    if (value === null) {
      if (!nullable) {
        value = clamp(0);
      }
      return;
    }
    value = clamp(value);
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
  <input
    {id}
    type="number"
    bind:value
    {min}
    {max}
    {placeholder}
    inputmode="numeric"
    onblur={handleBlur}
    class="w-full min-w-0 border border-white/20 bg-slate-950/45 px-3 py-3 text-center text-lg font-semibold tabular-nums text-white outline-none transition placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:text-cyan-50/35 focus:border-cyan-200/80 focus:bg-slate-950/65"
  />
  {#if hint}
    <span class="mt-2 block text-sm font-semibold text-cyan-200/85"
      >{@render hint()}</span
    >
  {/if}
  {#if help}
    <span class="mt-1 block text-sm text-cyan-50/55">{help}</span>
  {/if}
</label>

<style>
  /* Hide the native number spinners; values are arbitrary anyway. */
  input[type='number'] {
    -moz-appearance: textfield;
    appearance: textfield;
  }

  input[type='number']::-webkit-outer-spin-button,
  input[type='number']::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
</style>
