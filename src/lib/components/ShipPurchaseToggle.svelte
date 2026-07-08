<script lang="ts">
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import type { ScheduledPurchase } from '$lib/calculator/tokens';
  import type { ShipShopOffer } from '$lib/shop/generated-ship-offers';
  import tba_ship from '$lib/assets/tba_ship.png';

  let {
    offer,
    selected,
    selectionOrder = null,
    onToggle,
    scheduled = null
  }: {
    offer: ShipShopOffer;
    selected: boolean;
    selectionOrder?: number | null;
    onToggle: () => void;
    scheduled?: ScheduledPurchase | null;
  } = $props();

  const tierMap = [
    'I',
    'II',
    'III',
    'IV',
    'V',
    'VI',
    'VII',
    'VIII',
    'IX',
    'X',
    '★'
  ];
</script>

<button
  type="button"
  class={`grid min-h-32 grid-cols-[7rem_minmax(0,1fr)] gap-3 border p-3 text-left transition sm:grid-cols-[8rem_minmax(0,1fr)] ${
    selected
      ? 'border-cyan-200 bg-cyan-200/15 shadow-[0_0_0_1px_rgba(165,243,252,0.3)]'
      : 'border-white/15 bg-slate-950/25 hover:bg-white/[0.07]'
  }`}
  onclick={onToggle}
  aria-pressed={selected}
>
  <span
    class="flex h-24 items-center justify-center overflow-hidden bg-slate-950/40 sm:h-28"
  >
    {#if offer.image !== null}
      <img
        src={offer.image}
        alt=""
        class="h-full w-full object-contain p-1"
        loading="lazy"
      />
    {:else}
      <img
        src={tba_ship}
        alt=""
        class="h-full w-full object-contain p-1"
        loading="lazy"
      />
    {/if}
  </span>

  <span class="flex min-w-0 flex-col">
    <span
      class="heading flex items-center justify-between gap-2 text-xs font-semibold uppercase text-cyan-100/65"
    >
      <span class="min-w-0 truncate"
        >{tierMap[offer.tier - 1]}{#if offer.type}&nbsp;· {offer.type}{/if}</span
      >
      <span
        class={`shrink-0 border px-2 py-0.5 text-[0.65rem] ${
          selected
            ? 'border-cyan-200 bg-cyan-200 text-slate-950'
            : 'border-white/15 text-cyan-50/55'
        }`}
      >
        {#if selected}
          Selected{selectionOrder === null ? '' : ` (${selectionOrder})`}
        {:else}
          Buy
        {/if}
      </span>
    </span>
    <span class="mt-1 truncate text-lg font-bold text-white">
      {offer.name}
    </span>
    <span class="mt-1 text-xs font-semibold uppercase text-cyan-50/50">
      {#if offer.nation}{offer.nation} ·&nbsp;{/if}{offer.rarity}
    </span>
    <span class="mt-auto flex flex-col items-start gap-1">
      <span class="text-sm font-semibold text-cyan-100">
        {formatNumber(offer.tokenCost)} tokens
      </span>
      {#if selected && scheduled !== null}
        <span
          class={`text-xs font-semibold ${
            scheduled.affordable && scheduled.dateIso !== null
              ? 'text-cyan-200'
              : 'text-amber-200'
          }`}
        >
          {#if scheduled.affordable && scheduled.dateIso !== null}
            Affordable from {formatShortDate(scheduled.dateIso)}
          {:else}
            Not affordable by event end
          {/if}
        </span>
      {/if}
    </span>
  </span>
</button>
