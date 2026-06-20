<script lang="ts">
  import Box from './Box.svelte';
  import { formatNumber } from '$lib/calculator/format';

  let {
    title,
    value,
    icon,
    note
  }: {
    title: string;
    value: number;
    icon?: string;
    note?: string;
  } = $props();
</script>

<Box variant="dark" padding="p-4" class="h-full">
  <div class="flex h-full flex-col justify-between gap-3">
    <div class="heading text-sm font-semibold uppercase text-cyan-100/75">
      {title}
    </div>
    <div class="flex items-center gap-3">
      <div class="text-3xl font-bold text-white sm:text-4xl">
        {formatNumber(value)}
      </div>
      {#if icon}
        <img src={icon} alt="" class="h-9 w-9 object-contain" />
      {/if}
    </div>
    {#if note}
      <div class="text-sm text-cyan-50/60">{note}</div>
    {/if}
  </div>
</Box>
