<script module lang="ts">
  /** Open modals, oldest first; keyboard handling belongs to the last one. */
  const openModals: symbol[] = [];
</script>

<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { browser } from '$app/environment';

  let {
    title,
    onClose,
    children,
    footer,
    align = 'center',
    width = 'max-w-lg'
  }: {
    title: string;
    onClose: () => void;
    children: Snippet;
    footer?: Snippet;
    /** `bottom` renders a bottom sheet, used on small screens. */
    align?: 'center' | 'bottom';
    width?: string;
  } = $props();

  const titleId = $props.id();
  const modalId = Symbol(titleId);
  let dialogElement = $state<HTMLElement | undefined>(undefined);

  const focusableSelector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(', ');

  function focusableElements(): HTMLElement[] {
    return dialogElement === undefined
      ? []
      : [...dialogElement.querySelectorAll<HTMLElement>(focusableSelector)];
  }

  function handleKeydown(event: KeyboardEvent): void {
    // Only the topmost modal reacts, and never to a key a control inside it
    // already handled (e.g. Escape cancelling an inline rename).
    if (event.defaultPrevented || openModals.at(-1) !== modalId) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = focusableElements();
    if (focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // Captured during script init, before any child action can move focus into
  // the dialog, so closing returns focus to whatever opened it.
  const previouslyFocused = browser
    ? (document.activeElement as HTMLElement | null)
    : null;

  onMount(() => {
    openModals.push(modalId);

    // Children run their actions before this, so respect one that already
    // focused something inside the dialog (e.g. an input to select). Otherwise
    // prefer an element marked `data-autofocus`, else the first control.
    if (!dialogElement?.contains(document.activeElement)) {
      const preferred =
        dialogElement?.querySelector<HTMLElement>('[data-autofocus]') ??
        focusableElements()[0] ??
        dialogElement;
      preferred?.focus();
    }

    return () => {
      openModals.splice(openModals.indexOf(modalId), 1);
      previouslyFocused?.focus();
    };
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class={`fixed inset-0 z-40 flex justify-center ${
    align === 'bottom' ? 'items-end' : 'items-center p-4'
  }`}
>
  <button
    type="button"
    class="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
    onclick={onClose}
    aria-label={`Close ${title}`}
  ></button>
  <div
    bind:this={dialogElement}
    role="dialog"
    aria-modal="true"
    aria-labelledby={titleId}
    tabindex="-1"
    class={`relative w-full ${width} max-h-[85vh] overflow-y-auto border border-white/20 bg-slate-900 outline-none ${
      align === 'bottom' ? 'border-x-0 border-b-0' : 'p-5 sm:p-7'
    }`}
  >
    <div
      class={`flex items-center justify-between ${
        align === 'bottom' ? 'px-4 pt-3' : ''
      }`}
    >
      <h2 id={titleId} class="heading text-lg font-bold uppercase text-white">
        {title}
      </h2>
      <button
        type="button"
        class="heading border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/75 transition hover:bg-white/10"
        onclick={onClose}
      >
        Close
      </button>
    </div>

    {@render children()}

    {#if footer}
      <div class="mt-5 flex justify-end gap-2">
        {@render footer()}
      </div>
    {/if}
  </div>
</div>
