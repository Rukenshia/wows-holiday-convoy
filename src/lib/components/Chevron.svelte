<script lang="ts">
  /** Disclosure chevron; rotates when its `group` ancestor is open. */
  let { class: className = '' }: { class?: string } = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 20 20"
  fill="currentColor"
  class={`h-3.5 w-3.5 text-cyan-50/60 transition-transform group-open:rotate-180 ${className}`}
  aria-hidden="true"
>
  <path
    fill-rule="evenodd"
    d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
    clip-rule="evenodd"
  />
</svg>
