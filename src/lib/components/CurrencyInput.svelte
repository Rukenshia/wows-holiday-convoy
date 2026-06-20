<script lang="ts">
  let {
    id,
    label,
    value = $bindable(0),
    step = 1,
    min = 0,
    max,
    icon,
    help
  }: {
    id: string;
    label: string;
    value: number;
    step?: number;
    min?: number;
    max?: number;
    icon?: string;
    help?: string;
  } = $props();
</script>

<label for={id} class="block">
  <span
    class="heading mb-2 flex items-center gap-2 text-sm font-semibold uppercase text-cyan-100/80"
  >
    {#if icon}
      <img src={icon} alt="" class="h-5 w-5 object-contain" />
    {/if}
    {label}
  </span>
  <input
    {id}
    type="number"
    bind:value
    {step}
    {min}
    {max}
    class="w-full border border-white/20 bg-slate-950/45 px-3 py-3 text-lg font-semibold text-white outline-none transition focus:border-cyan-200/80 focus:bg-slate-950/65"
  />
  {#if help}
    <span class="mt-1 block text-sm text-cyan-50/55">{help}</span>
  {/if}
</label>
