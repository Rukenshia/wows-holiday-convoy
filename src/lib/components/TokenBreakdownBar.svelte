<script lang="ts">
  import coalIcon from '$lib/assets/coal.svg';
  import steelIcon from '$lib/assets/steel.svg';
  import researchPointsIcon from '$lib/assets/research_points.svg';
  import dubloonIcon from '$lib/assets/dubloon.svg';
  import { formatNumber } from '$lib/calculator/format';
  import type { ResourceKind } from '$lib/calculator/event';

  let {
    startingTokens = 0,
    missionTokens,
    resourceTokens,
    doubloonPackCost = 0,
    shipPurchaseCost = 0,
    net,
    netLabel = 'Tokens available'
  }: {
    startingTokens?: number;
    missionTokens: number;
    resourceTokens: Record<ResourceKind, number>;
    doubloonPackCost?: number;
    shipPurchaseCost?: number;
    net: number;
    netLabel?: string;
  } = $props();

  interface Segment {
    key: string;
    label: string;
    value: number;
    color: string;
    icon?: string;
  }

  let segments = $derived(
    (
      [
        {
          key: 'startingBalance',
          label: 'Current balance',
          value: startingTokens,
          color: '#fcd34d'
        },
        {
          key: 'missions',
          label: 'Missions',
          value: missionTokens,
          color: '#5eead4'
        },
        {
          key: 'coal',
          label: 'Coal',
          value: resourceTokens.coal,
          color: '#fb923c',
          icon: coalIcon
        },
        {
          key: 'steel',
          label: 'Steel',
          value: resourceTokens.steel,
          color: '#cbd5e1',
          icon: steelIcon
        },
        {
          key: 'researchPoints',
          label: 'Research points',
          value: resourceTokens.researchPoints,
          icon: researchPointsIcon,
          color: '#c4b5fd'
        }
      ] satisfies Segment[]
    ).filter((segment) => segment.value > 0)
  );

  let gross = $derived(
    startingTokens +
      missionTokens +
      resourceTokens.coal +
      resourceTokens.steel +
      resourceTokens.researchPoints
  );

  function percent(value: number): number {
    return gross === 0 ? 0 : Math.round((value / gross) * 100);
  }
</script>

<div>
  {#if gross === 0}
    <p class="text-sm text-cyan-50/55">
      No tokens yet — add a play plan or turn on a resource to see where your
      tokens come from.
    </p>
  {:else}
    <div
      class="flex h-3 w-full overflow-hidden rounded-full bg-slate-950/50"
      role="img"
      aria-label="Token sources breakdown"
    >
      {#each segments as segment (segment.key)}
        <div
          class="h-full"
          style={`width: ${(segment.value / gross) * 100}%; background-color: ${segment.color};`}
        ></div>
      {/each}
    </div>

    <dl class="mt-4 space-y-2.5 text-sm">
      {#each segments as segment (segment.key)}
        <div class="flex items-center justify-between gap-3">
          <dt class="flex items-center gap-2 text-cyan-50/75">
            <span
              class="inline-block h-2.5 w-2.5 rounded-full"
              style={`background-color: ${segment.color};`}
            ></span>
            {#if segment.icon}
              <img src={segment.icon} alt="" class="h-4 w-4 object-contain" />
            {/if}
            {segment.label}
            <span class="text-cyan-50/40">{percent(segment.value)}%</span>
          </dt>
          <dd class="font-semibold text-white">
            {formatNumber(segment.value)}
          </dd>
        </div>
      {/each}

      {#if doubloonPackCost > 0}
        <div
          class="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5 text-amber-100/80"
        >
          <dt class="flex items-center gap-2">
            <img src={dubloonIcon} alt="" class="h-4 w-4 object-contain" />
            Doubloon packs
          </dt>
          <dd class="font-semibold">&minus;{formatNumber(doubloonPackCost)}</dd>
        </div>
      {/if}

      {#if shipPurchaseCost > 0}
        <div
          class="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5 text-amber-100/80"
        >
          <dt>Ships</dt>
          <dd class="font-semibold">&minus;{formatNumber(shipPurchaseCost)}</dd>
        </div>
      {/if}

      <div
        class="flex items-center justify-between gap-3 border-t border-white/15 pt-2.5"
      >
        <dt class="font-semibold text-cyan-100">{netLabel}</dt>
        <dd class="text-lg font-bold text-white">{formatNumber(net)}</dd>
      </div>
    </dl>
  {/if}
</div>
