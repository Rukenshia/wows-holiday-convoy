<script lang="ts">
  import { formatNumber } from '$lib/calculator/format';
  import {
    scheduledSpend,
    type ProjectionResult
  } from '$lib/calculator/tokens';
  import TokenBreakdownBar from './TokenBreakdownBar.svelte';

  let { projection }: { projection: ProjectionResult } = $props();

  let purchases = $derived(projection.purchaseSchedule.purchases);
  let doubloonPackSpend = $derived(scheduledSpend(purchases, 'doubloonPack'));
  let shipSpend = $derived(scheduledSpend(purchases, 'ship'));
</script>

<TokenBreakdownBar
  startingTokens={projection.startingTokens}
  missionTokens={projection.missionTokens}
  resourceTokens={projection.resourceTokens}
  doubloonPackCost={doubloonPackSpend}
  shipPurchaseCost={shipSpend}
  net={projection.projectedTokens}
  netLabel="Projected tokens"
/>
<div class="mt-3 flex items-center justify-between text-sm text-cyan-50/70">
  <span>Credits if unused</span>
  <span class="font-semibold text-white">
    {formatNumber(projection.leftoverCredits)}
  </span>
</div>
