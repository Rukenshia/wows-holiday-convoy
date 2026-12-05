<script lang="ts">
  import { onDestroy } from 'svelte';
  import { MAX_PLAN_NAME_LENGTH, type Plan } from '$lib/plans/model';
  import { buildShareUrl } from '$lib/plans/share';
  import { planStore } from '$lib/plans/store.svelte';
  import Modal from './Modal.svelte';

  let {
    plan,
    onClose
  }: {
    plan: Plan;
    onClose: () => void;
  } = $props();

  // Seeded up front so the input already holds the name when it is selected.
  // svelte-ignore state_referenced_locally
  let nameDraft = $state(plan.name);
  let copied = $state(false);
  let urlInputEl: HTMLInputElement | undefined;
  let copyResetTimeout: ReturnType<typeof setTimeout> | undefined;

  let url = $derived(buildShareUrl(plan));

  function updateName(event: Event): void {
    const value = (event.currentTarget as HTMLInputElement).value;
    nameDraft = value;
    planStore.rename(plan.id, value);
  }

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
      clearTimeout(copyResetTimeout);
      copyResetTimeout = setTimeout(() => (copied = false), 1500);
    } catch {
      urlInputEl?.select();
    }
  }

  function focusAndSelectName(node: HTMLInputElement): void {
    node.focus();
    node.select();
  }

  onDestroy(() => {
    clearTimeout(copyResetTimeout);
  });
</script>

<Modal title="Share this plan" {onClose} width="max-w-md">
  <p class="mt-2 text-sm text-cyan-50/65">
    Anyone with this link can preview and import a copy of this plan.
  </p>

  <label class="mt-4 block">
    <span
      class="heading mb-1.5 block text-xs font-semibold uppercase text-cyan-100/75"
    >
      Plan name
    </span>
    <input
      type="text"
      value={nameDraft}
      oninput={updateName}
      use:focusAndSelectName
      maxlength={MAX_PLAN_NAME_LENGTH}
      class="heading w-full border border-white/20 bg-slate-950/45 px-3 py-2 text-sm font-semibold uppercase text-white outline-none focus:border-cyan-200/80"
    />
  </label>

  <div class="mt-4 flex gap-2">
    <input
      type="text"
      readonly
      value={url}
      bind:this={urlInputEl}
      aria-label="Share link"
      class="w-full min-w-0 border border-white/20 bg-slate-950/45 px-3 py-2 text-sm text-white outline-none focus:border-cyan-200/80"
      onclick={(event) => (event.currentTarget as HTMLInputElement).select()}
    />
    <button
      type="button"
      class="heading shrink-0 border border-cyan-100/25 bg-cyan-200 px-3 py-2 text-xs font-semibold uppercase text-slate-950 transition hover:bg-cyan-100"
      onclick={copy}
    >
      {copied ? 'Copied!' : 'Copy'}
    </button>
  </div>
</Modal>
