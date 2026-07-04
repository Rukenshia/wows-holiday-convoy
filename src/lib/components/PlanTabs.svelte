<script lang="ts">
  import { planStore } from '$lib/plans/store.svelte';
  import { planColor } from '$lib/plans/model';

  let renamingId = $state<string | null>(null);
  let draftName = $state('');
  let confirmingDeleteId = $state<string | null>(null);

  function selectPlan(id: string): void {
    confirmingDeleteId = null;
    if (renamingId !== id) {
      renamingId = null;
    }
    planStore.setActive(id);
  }

  function startRename(id: string, currentName: string): void {
    confirmingDeleteId = null;
    renamingId = id;
    draftName = currentName;
  }

  function commitRename(): void {
    if (renamingId !== null) {
      planStore.rename(renamingId, draftName);
    }
    renamingId = null;
  }

  function onRenameKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      commitRename();
    } else if (event.key === 'Escape') {
      renamingId = null;
    }
  }

  function addPlan(): void {
    confirmingDeleteId = null;
    renamingId = null;
    planStore.add();
  }

  function duplicateActive(): void {
    confirmingDeleteId = null;
    renamingId = null;
    planStore.duplicate(planStore.activeId);
  }

  function deleteActive(): void {
    renamingId = null;
    if (confirmingDeleteId === planStore.activeId) {
      planStore.remove(planStore.activeId);
      confirmingDeleteId = null;
    } else {
      confirmingDeleteId = planStore.activeId;
    }
  }

  function focusInput(node: HTMLInputElement): void {
    node.focus();
    node.select();
  }
</script>

<div class="flex flex-wrap items-center gap-2">
  {#each planStore.plans as plan (plan.id)}
    {#if renamingId === plan.id}
      <span
        class="flex items-center gap-2 border border-cyan-200 bg-slate-950/60 px-3 py-2"
      >
        <span
          class="h-2.5 w-2.5 shrink-0 rounded-full"
          style={`background-color: ${planColor(plan)};`}
        ></span>
        <input
          type="text"
          bind:value={draftName}
          onblur={commitRename}
          onkeydown={onRenameKeydown}
          use:focusInput
          maxlength={24}
          class="heading w-28 bg-transparent text-sm font-semibold uppercase text-cyan-50 outline-none"
          aria-label="Plan name"
        />
      </span>
    {:else}
      <button
        type="button"
        class={`heading flex items-center gap-2 border px-3 py-2 text-sm font-semibold uppercase transition ${
          plan.id === planStore.activeId
            ? 'border-cyan-200 bg-cyan-200 text-slate-950'
            : 'border-white/20 bg-slate-950/35 text-cyan-50 hover:bg-white/10'
        }`}
        onclick={() => selectPlan(plan.id)}
        ondblclick={() => startRename(plan.id, plan.name)}
        title={plan.id === planStore.activeId
          ? 'Double-click to rename'
          : `Switch to ${plan.name}`}
      >
        <span
          class="h-2.5 w-2.5 shrink-0 rounded-full"
          style={`background-color: ${planColor(plan)};`}
        ></span>
        {plan.name}
      </button>
    {/if}
  {/each}

  {#if planStore.canAdd}
    <button
      type="button"
      class="heading border border-dashed border-white/25 px-3 py-2 text-sm font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10 hover:text-cyan-50"
      onclick={addPlan}
    >
      + New plan
    </button>
  {/if}

  <span class="ml-auto flex items-center gap-2">
    <button
      type="button"
      class="heading border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
      onclick={() => startRename(planStore.activeId, planStore.active.name)}
    >
      Rename
    </button>
    {#if planStore.canAdd}
      <button
        type="button"
        class="heading border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
        onclick={duplicateActive}
      >
        Duplicate
      </button>
    {/if}
    {#if planStore.canDelete}
      <button
        type="button"
        class={`heading border px-2.5 py-2 text-xs font-semibold uppercase transition ${
          confirmingDeleteId === planStore.activeId
            ? 'border-amber-300/40 bg-amber-950/50 text-amber-200 hover:bg-amber-950/70'
            : 'border-white/15 bg-white/5 text-cyan-50/70 hover:bg-white/10'
        }`}
        onclick={deleteActive}
        onblur={() => (confirmingDeleteId = null)}
      >
        {confirmingDeleteId === planStore.activeId ? 'Delete?' : 'Delete'}
      </button>
    {/if}
  </span>
</div>
