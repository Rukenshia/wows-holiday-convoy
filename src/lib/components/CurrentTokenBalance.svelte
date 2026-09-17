<script lang="ts">
  import Box from './Box.svelte';
  import CurrencyInput from './CurrencyInput.svelte';
  import { tokenBalanceStore } from '$lib/token-balance.svelte';
</script>

<Box variant="subtle" padding="p-4 sm:p-5">
  <div
    class="grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_15rem] sm:gap-6"
  >
    <div class="flex items-start gap-3">
      <span
        aria-hidden="true"
        class="heading flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-200/40 bg-amber-200/15 text-lg font-bold text-amber-200"
      >
        ★
      </span>
      <div>
        <div class="heading text-sm font-semibold uppercase text-cyan-100/70">
          Current token balance
        </div>
        <p class="mt-1 text-sm text-cyan-50/65">
          Enter your current unspent tokens. Every plan adds this balance to
          future earnings from the remaining event days. Tokens earned earlier
          are not added automatically.
        </p>
      </div>
    </div>

    <CurrencyInput
      id="current-token-balance"
      label="Tokens you already have"
      bind:value={tokenBalanceStore.currentTokens}
      min={0}
      max={Number.MAX_SAFE_INTEGER}
      help="Saved on this device."
      hideLabel
    />
  </div>
</Box>
