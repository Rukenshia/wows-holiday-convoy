<script lang="ts">
  import { formatNumber } from '$lib/calculator/format';
  import { goalCost } from '$lib/calculator/recommendations';
  import type { ProjectionResult } from '$lib/calculator/tokens';
  import {
    battlesLabel,
    MAX_PLAN_NAME_LENGTH,
    planColor,
    type Plan
  } from '$lib/plans/model';
  import { shareUi } from '$lib/plans/share-ui.svelte';
  import { planStore } from '$lib/plans/store.svelte';

  let {
    plan,
    projection,
    active = false,
    onSelect
  }: {
    plan: Plan;
    projection: ProjectionResult;
    active?: boolean;
    onSelect?: () => void;
  } = $props();

  let renaming = $state(false);
  let draftName = $state('');
  let confirmingDelete = $state(false);

  function select(): void {
    confirmingDelete = false;
    planStore.setActive(plan.id);
    onSelect?.();
  }

  function startRename(): void {
    confirmingDelete = false;
    draftName = plan.name;
    renaming = true;
  }

  function commitRename(): void {
    if (renaming) {
      planStore.rename(plan.id, draftName);
    }
    renaming = false;
  }

  function onRenameKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      commitRename();
    } else if (event.key === 'Escape') {
      // Handled here: keep an enclosing modal (the mobile sheet) open.
      event.preventDefault();
      renaming = false;
    }
  }

  function duplicate(): void {
    confirmingDelete = false;
    planStore.duplicate(plan.id);
  }

  function share(): void {
    confirmingDelete = false;
    shareUi.open(plan);
  }

  function remove(): void {
    if (confirmingDelete) {
      planStore.remove(plan.id);
      confirmingDelete = false;
    } else {
      confirmingDelete = true;
    }
  }

  function focusInput(node: HTMLInputElement): void {
    node.focus();
    node.select();
  }

  let battles = $derived(battlesLabel(plan.dailyBattles));
  let selectedShipsLabel = $derived(
    plan.selectedShipIds.length === 0
      ? ''
      : ` · ${formatNumber(plan.selectedShipIds.length)} ship${
          plan.selectedShipIds.length === 1 ? '' : 's'
        }`
  );
  let planGoalCost = $derived(goalCost(plan));
  let coveragePercent = $derived(
    planGoalCost === 0
      ? 0
      : Math.min(999, Math.round((projection.grossTokens / planGoalCost) * 100))
  );
</script>

<div
  class={`relative border transition ${
    active
      ? 'border-cyan-200 bg-white/10'
      : 'border-white/15 bg-slate-950/35 hover:bg-white/5'
  }`}
>
  <!-- Stretched select button: the whole card is clickable without nesting
       other controls inside it. -->
  <button
    type="button"
    class="absolute inset-0 z-0 w-full cursor-pointer outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan-200"
    onclick={select}
    aria-pressed={active}
    aria-label={`Select plan ${plan.name}`}
  ></button>

  <div class="pointer-events-none relative z-10 px-3 py-2.5">
    <div class="flex items-baseline justify-between gap-3">
      <span
        class="heading flex min-w-0 items-center gap-2 text-sm font-semibold uppercase text-cyan-50"
      >
        <span
          class="h-2.5 w-2.5 shrink-0 rounded-full"
          style={`background-color: ${planColor(plan)};`}
        ></span>
        {#if renaming}
          <input
            type="text"
            bind:value={draftName}
            onblur={commitRename}
            onkeydown={onRenameKeydown}
            use:focusInput
            maxlength={MAX_PLAN_NAME_LENGTH}
            class="heading pointer-events-auto w-full bg-transparent text-sm font-semibold uppercase text-cyan-50 outline-none"
            aria-label="Plan name"
          />
        {:else}
          <span class="truncate">{plan.name}</span>
          {#if active}
            <button
              type="button"
              class="pointer-events-auto shrink-0 text-cyan-50/50 transition hover:text-cyan-50"
              onclick={startRename}
              aria-label="Rename plan"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                class="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path
                  d="M17.414 2.586a2 2 0 0 0-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 0 0 0-2.828Z"
                />
                <path
                  d="M2 6a2 2 0 0 1 2-2h4a1 1 0 0 1 0 2H4v10h10v-4a1 1 0 1 1 2 0v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6Z"
                />
              </svg>
            </button>
          {/if}
        {/if}
      </span>
      <span
        class="flex shrink-0 items-baseline gap-2 text-lg font-bold text-white"
      >
        {formatNumber(projection.projectedTokens)}
        {#if planGoalCost > 0}
          <span class="text-xs font-semibold text-cyan-100/65">
            {coveragePercent}%
          </span>
        {/if}
      </span>
    </div>

    {#if active}
      <div class="mt-1.5 text-xs text-cyan-50/50">
        {battles} battles/day · {formatNumber(projection.effectivePlayDays)} days
        {selectedShipsLabel}
      </div>
    {/if}
  </div>

  {#if active}
    <div class="relative z-10 flex gap-1.5 border-t border-white/10 px-3 py-2">
      {#if planStore.canAdd}
        <button
          type="button"
          class="heading px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-cyan-50/60 transition hover:bg-white/10 hover:text-cyan-50"
          onclick={duplicate}
        >
          Duplicate
        </button>
      {/if}
      <button
        type="button"
        class="heading px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-cyan-50/60 transition hover:bg-white/10 hover:text-cyan-50"
        onclick={share}
      >
        Share
      </button>
      {#if planStore.canDelete}
        <button
          type="button"
          class={`heading ml-auto px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase transition ${
            confirmingDelete
              ? 'bg-amber-950/60 text-amber-200 hover:bg-amber-950/80'
              : 'text-cyan-50/60 hover:bg-white/10 hover:text-cyan-50'
          }`}
          onclick={remove}
          onblur={() => (confirmingDelete = false)}
        >
          {confirmingDelete ? 'Delete?' : 'Delete'}
        </button>
      {/if}
    </div>
  {/if}
</div>
