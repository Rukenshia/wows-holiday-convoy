<script lang="ts">
  import { formatNumber } from '$lib/calculator/format';
  import type { ShipShopOffer } from '$lib/shop/generated-ship-offers';

  let {
    offer,
    selected,
    onToggle
  }: {
    offer: ShipShopOffer;
    selected: boolean;
    onToggle: () => void;
  } = $props();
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
    <img
      src={offer.image}
      alt=""
      class="h-full w-full object-contain p-1"
      loading="lazy"
    />
  </span>

  <span class="flex min-w-0 flex-col">
    <span
      class="heading flex items-center justify-between gap-2 text-xs font-semibold uppercase text-cyan-100/65"
    >
      <span>Tier {offer.tier} {offer.type}</span>
      <span
        class={`shrink-0 border px-2 py-0.5 text-[0.65rem] ${
          selected
            ? 'border-cyan-200 bg-cyan-200 text-slate-950'
            : 'border-white/15 text-cyan-50/55'
        }`}
      >
        {selected ? 'Selected' : 'Buy'}
      </span>
    </span>
    <span class="mt-1 truncate text-lg font-bold text-white">
      {offer.name}
    </span>
    <span class="mt-auto text-sm font-semibold text-cyan-100">
      {formatNumber(offer.tokenCost)} tokens
    </span>
  </span>
</button>
