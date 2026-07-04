<script lang="ts">
  import type { Plan } from '$lib/plans/model';
  import { buildShareUrl } from '$lib/plans/share';
  import { planStore } from '$lib/plans/store.svelte';

  let {
    plan,
    onClose
  }: {
    plan: Plan;
    onClose: () => void;
  } = $props();

  let nameDraft = $state('');
  let copied = $state(false);
  let urlInputEl: HTMLInputElement | undefined;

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
      setTimeout(() => (copied = false), 1500);
    } catch {
      urlInputEl?.select();
    }
  }

  function focusAndSelectName(node: HTMLInputElement): void {
    nameDraft = plan.name;
    node.focus();
    node.select();
  }
</script>

<div class="fixed inset-0 z-40 flex items-center justify-center p-4">
  <button
    type="button"
    class="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
    onclick={onClose}
    aria-label="Close share link"
  ></button>
  <div
    class="relative w-full max-w-md border border-white/20 bg-slate-900 p-5 sm:p-7"
  >
    <div class="flex items-center justify-between">
      <span class="heading text-lg font-bold uppercase text-white">
        Share this plan
      </span>
      <button
        type="button"
        class="heading border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/75 transition hover:bg-white/10"
        onclick={onClose}
      >
        Close
      </button>
    </div>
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
        maxlength={24}
        class="heading w-full border border-white/20 bg-slate-950/45 px-3 py-2 text-sm font-semibold uppercase text-white outline-none focus:border-cyan-200/80"
      />
    </label>

    <div class="mt-4 flex gap-2">
      <input
        type="text"
        readonly
        value={url}
        bind:this={urlInputEl}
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
  </div>
</div>
