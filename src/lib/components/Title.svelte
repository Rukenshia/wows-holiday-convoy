<script lang="ts">
  let {
    children,
    subtitle,
    size = 'text-3xl sm:text-4xl',
    align = 'text-left'
  }: {
    children?: import('svelte').Snippet;
    subtitle?: import('svelte').Snippet;
    size?: string;
    align?: string;
  } = $props();
</script>

<div class={align}>
  <h2
    class={`heading ${size} font-bold uppercase tracking-normal text-white drop-shadow-xl`}
  >
    {@render children?.()}
  </h2>
  {#if subtitle}
    <p class="heading mt-1 text-base text-cyan-50/75 sm:text-lg">
      {@render subtitle()}
    </p>
  {/if}
</div>
