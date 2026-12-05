<script lang="ts">
  type Variant = 'light' | 'dark' | 'subtle';

  let {
    children,
    variant = 'light',
    padding = 'p-5'
  }: {
    children?: import('svelte').Snippet;
    variant?: Variant;
    padding?: string;
  } = $props();

  const variants: Record<Variant, string> = {
    light: 'bg-white/10 outline-white/30',
    dark: 'bg-slate-950/45 outline-white/20',
    subtle: 'bg-cyan-950/35 outline-cyan-200/15'
  };
</script>

<section
  class={`backdrop-blur ${padding} ${variants[variant]} outline outline-1 -outline-offset-1`}
>
  {@render children?.()}
</section>
