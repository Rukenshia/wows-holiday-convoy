<script lang="ts">
  import type { Snippet } from 'svelte';
  import { formatNumber } from '$lib/calculator/format';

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
    placeholder,
    normalizeOnBlur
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
    normalizeOnBlur?: (value: number) => number;
  } = $props();

  let focused = $state(false);
  let display = $state(formatValue(value));

  // Keep the visible text in sync with the bound value while not editing, so
  // programmatic updates (shortcut chips, "Convert all") reformat correctly.
  $effect(() => {
    if (!focused) {
      display = formatValue(value);
    }
  });

  function formatValue(next: number | null): string {
    return next === null ? '' : formatNumber(next);
  }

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

  function handleFocus(): void {
    focused = true;
    display = value === null ? '' : String(value);
  }

  function handleBeforeInput(event: InputEvent): void {
    if (typeof max !== 'number' || event.data === null) {
      return;
    }

    const input = event.currentTarget as HTMLInputElement;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const nextText = `${input.value.slice(0, start)}${event.data}${input.value.slice(end)}`;
    const nextDigits = nextText.replace(/\D/g, '');

    if (nextDigits !== '' && Number(nextDigits) > max) {
      event.preventDefault();
      setInputValue(input, String(max));
      value = max;
    }
  }

  function handleInput(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');

    if (digits === '') {
      setInputValue(input, '');
      value = nullable ? null : 0;
      return;
    }

    const next = clamp(Number(digits));
    setInputValue(input, String(next));
    value = next;
  }

  function setInputValue(input: HTMLInputElement, nextDisplay: string): void {
    display = nextDisplay;
    input.value = nextDisplay;
  }

  function handleBlur(): void {
    focused = false;
    if (value === null) {
      if (!nullable) {
        value = normalize(clamp(0));
      }
    } else {
      value = normalize(clamp(value));
    }
    display = formatValue(value);
  }

  function normalize(next: number): number {
    return normalizeOnBlur ? clamp(normalizeOnBlur(next)) : next;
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
    type="text"
    inputmode="numeric"
    value={display}
    {placeholder}
    onfocus={handleFocus}
    onbeforeinput={handleBeforeInput}
    oninput={handleInput}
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
