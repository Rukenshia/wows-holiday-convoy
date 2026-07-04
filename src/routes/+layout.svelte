<script lang="ts">
  import '../app.css';

  import wallpaper from '$lib/assets/wallpaper.jpeg';
  import whale from '$lib/assets/christmas.png';

  let { children }: { children?: import('svelte').Snippet } = $props();
</script>

<div class="relative flex min-h-screen flex-col overflow-hidden">
  <div class="fixed inset-0 -z-10">
    <div
      class="absolute inset-0 bg-cover bg-bottom"
      style={`background-image: url('${wallpaper}')`}
    ></div>
    <div class="absolute inset-0 bg-cyan-950/70"></div>
    <div
      class="absolute inset-0 bg-linear-to-b from-cyan-950/10 via-cyan-950/70 to-cyan-950"
    ></div>
  </div>

  <main class="relative z-10 flex-1 px-4 pb-16 pt-12 sm:px-8 lg:px-16">
    <div class="mx-auto grid max-w-6xl grid-cols-1 gap-8">
      <header class="text-center">
        <img src={whale} alt="" class="mx-auto h-40 object-contain sm:h-52" />
        <h1
          class="heading text-4xl font-bold uppercase tracking-normal text-white drop-shadow-2xl sm:text-6xl"
        >
          Lemming Train
        </h1>
        <p
          class="heading mt-2 text-lg text-cyan-50/80 drop-shadow-xl sm:text-2xl"
        >
          Calculate rewards for the Holiday Convoy event
        </p>
      </header>

      {@render children?.()}
    </div>
  </main>

  <footer
    class="relative z-10 bg-cyan-950/85 px-4 py-6 text-center text-sm text-cyan-300/80"
  >
    Made by Rukenshia. This website is not affiliated with Wargaming.
  </footer>
</div>
