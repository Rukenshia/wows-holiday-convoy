<script lang="ts">
  import { formatNumber } from '$lib/calculator/format';
  import type {
    GoalPaceAdvice,
    ProjectionResult
  } from '$lib/calculator/tokens';
  import { planColor, type Plan } from '$lib/plans/model';
  import { planStore } from '$lib/plans/store.svelte';

  let {
    plan,
    projection,
    advice = null,
    active = false,
    onSelect
  }: {
    plan: Plan;
    projection: ProjectionResult;
    advice?: GoalPaceAdvice | null;
    active?: boolean;
    onSelect?: () => void;
  } = $props();

  let renaming = $state(false);
  let draftName = $state('');
  let confirmingDelete = $state(false);

  const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });

  let goalEnabled = $derived(
    planStore.goal.enabled && projection.goal !== null
  );
  let progressPercent = $derived.by(() => {
    if (!goalEnabled || planStore.goal.targetTokens <= 0) {
      return 0;
    }
    return Math.min(
      100,
      (projection.projectedTokens / planStore.goal.targetTokens) * 100
    );
  });

  let statusText = $derived.by(() => {
    const goal = projection.goal;
    if (!goalEnabled || goal === null) {
      return null;
    }
    if (goal.status === 'covered') {
      return `Covered by resources · +${formatNumber(goal.surplusTokens)} over`;
    }
    if (goal.status === 'reachable') {
      const surplus =
        goal.surplusTokens > 0
          ? ` · +${formatNumber(goal.surplusTokens)} over`
          : '';
      if (goal.reachDateIso !== null) {
        return `Goal by ${formatReachDate(goal.reachDateIso)}${surplus}`;
      }
      return `Goal in ${formatNumber(goal.playDaysNeeded)} play-days${surplus}`;
    }
    return `${formatNumber(goal.shortfallTokens)} short${adviceText()}`;
  });

  function adviceText(): string {
    if (advice === null) {
      return ' · raise pace or add resources';
    }
    if (advice.kind === 'moreDays') {
      return ` · +${advice.extraDaysPerWeek} d/wk reaches it`;
    }
    if (advice.kind === 'moreTotalDays') {
      return ` · ${formatNumber(advice.totalDays)} total days reaches it`;
    }
    return ` · ${advice.battlesPerDay} battles/day reaches it`;
  }

  function formatReachDate(iso: string): string {
    const [year, month, day] = iso.split('-').map(Number);
    return dateFormat.format(Date.UTC(year, month - 1, day));
  }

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
      renaming = false;
    }
  }

  function duplicate(): void {
    confirmingDelete = false;
    planStore.duplicate(plan.id);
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

  let battlesLabel = $derived(
    plan.dailyBattles >= 5 ? '5+' : `${plan.dailyBattles}`
  );
</script>

<div
  class={`border transition ${
    active
      ? 'border-cyan-200 bg-white/10'
      : 'border-white/15 bg-slate-950/35 hover:bg-white/5'
  }`}
>
  <button type="button" class="w-full px-3 py-2.5 text-left" onclick={select}>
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
            onclick={(event) => event.stopPropagation()}
            use:focusInput
            maxlength={24}
            class="heading w-full bg-transparent text-sm font-semibold uppercase text-cyan-50 outline-none"
            aria-label="Plan name"
          />
        {:else}
          <span class="truncate">{plan.name}</span>
        {/if}
      </span>
      <span class="shrink-0 text-lg font-bold text-white">
        {formatNumber(projection.projectedTokens)}
      </span>
    </div>

    {#if goalEnabled}
      <div
        class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-950/60"
      >
        <div
          class="h-full rounded-full"
          style={`width: ${progressPercent}%; background-color: ${planColor(plan)};`}
        ></div>
      </div>
      <div
        class={`mt-1.5 text-xs ${
          projection.goal?.status === 'short'
            ? 'text-amber-200/90'
            : 'text-cyan-50/70'
        }`}
      >
        {statusText}
      </div>
    {/if}

    <div class="mt-1.5 text-xs text-cyan-50/50">
      {battlesLabel} battles/day · {formatNumber(projection.effectivePlayDays)} play-days
    </div>
  </button>

  {#if active}
    <div class="flex gap-1.5 border-t border-white/10 px-3 py-2">
      <button
        type="button"
        class="heading px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-cyan-50/60 transition hover:bg-white/10 hover:text-cyan-50"
        onclick={startRename}
      >
        Rename
      </button>
      {#if planStore.canAdd}
        <button
          type="button"
          class="heading px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-cyan-50/60 transition hover:bg-white/10 hover:text-cyan-50"
          onclick={duplicate}
        >
          Duplicate
        </button>
      {/if}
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
