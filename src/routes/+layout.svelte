<script lang="ts">
  import '../app.css';

  import wallpaper from '$lib/assets/wallpaper_anniversary.jpeg';
  import convoy from '$lib/assets/convoy.svg';

  let { children }: { children?: import('svelte').Snippet } = $props();
</script>

<div class="relative flex min-h-screen flex-col">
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

  <main class="relative z-10 flex-1 px-4 pb-4 pt-12 sm:px-8 lg:px-16">
    <div class="mx-auto grid max-w-6xl grid-cols-1 gap-8">
      <header class="text-center">
        <img src={convoy} alt="" class="mx-auto h-40 object-contain sm:h-52" />
        <h1
          class="heading text-4xl font-bold uppercase tracking-normal text-white drop-shadow-2xl sm:text-6xl"
        >
          Holiday Convoy Planner
        </h1>
        <p
          class="heading mt-2 text-lg text-cyan-50/80 drop-shadow-xl sm:text-2xl"
        >
          Calculate rewards for the Holiday Convoy event
        </p>
        <a
          href="https://blog.worldofwarships.com/blog/holiday-convoy-sets-sail"
          target="_blank"
          rel="noopener noreferrer"
          class="heading mt-5 inline-flex items-center gap-2 border border-cyan-200/35 bg-cyan-950/45 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/90 shadow-lg backdrop-blur-sm transition hover:border-cyan-100/60 hover:bg-cyan-900/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
        >
          Full event details &amp; rules
          <span aria-hidden="true">↗</span>
        </a>
      </header>

      {@render children?.()}
    </div>
  </main>

  <footer
    class="relative z-1 bg-cyan-950/85 px-4 py-6 text-center text-sm text-cyan-300/80"
  >
    Made by Rukenshia. This website is not affiliated with Wargaming.
    <a
      href="https://buymeacoffee.com/rukenshia"
      target="_blank"
      rel="noopener noreferrer"
      class="text-cyan-200/90 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-100"
    >
      Buy me a coffee
    </a>
  </footer>
</div>
