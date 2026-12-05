<script lang="ts">
  import '../app.css';

  import wallpaper from '$lib/assets/wallpaper_anniversary.jpeg';
  import convoy from '$lib/assets/convoy.svg';
  import bmcLogo from '$lib/assets/bmc-logo.svg';

  let { children }: { children?: import('svelte').Snippet } = $props();

  const GITHUB_URL = 'https://github.com/Rukenshia/wows-holiday-convoy';
</script>

{#snippet githubMark()}
  <svg
    viewBox="0 0 16 16"
    fill="currentColor"
    aria-hidden="true"
    class="h-4 w-4 shrink-0"
  >
    <path
      d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
    />
  </svg>
{/snippet}

<div class="relative flex min-h-screen flex-col">
  <a
    href="https://whaling.in.fkn.space"
    target="_blank"
    rel="noopener noreferrer"
    class="group relative z-20 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 border-b border-amber-200/25 bg-cyan-950/85 px-4 py-2.5 text-center backdrop-blur-sm transition hover:border-amber-200/50 hover:bg-cyan-900/85 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300"
  >
    <span
      class="heading text-xs font-medium uppercase tracking-wider text-cyan-100/85 sm:text-sm"
    >
      <svg
        viewBox="0 0 22 12"
        aria-hidden="true"
        class="pennant mr-1.5 inline-block h-3 w-auto -translate-y-px drop-shadow"
      >
        <path d="M0 0 L22 6 L0 12 Z" fill="#fcd34d" />
        <path d="M0 0 L11 3 L11 9 L0 12 Z" fill="#f59e0b" />
      </svg>
      Looking to plan your
      <span class="text-amber-300">11th&nbsp;Anniversary</span> rewards?
      <span
        class="font-bold text-white underline decoration-amber-300/50 decoration-2 underline-offset-4 transition group-hover:decoration-amber-300"
      >
        Check out Warship Whaling
      </span>
      <span
        aria-hidden="true"
        class="inline-block transition-transform group-hover:translate-x-1"
      >
        →
      </span>
    </span>
  </a>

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
        <div class="mt-5 flex flex-wrap items-center justify-center gap-3">
          <a
            href="https://worldofwarships.eu/en/news/general-news/holiday-convoy-six-months-of-rewards/"
            target="_blank"
            rel="noopener noreferrer"
            class="heading inline-flex items-center gap-2 border border-cyan-200/35 bg-cyan-950/45 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/90 shadow-lg backdrop-blur-sm transition hover:border-cyan-100/60 hover:bg-cyan-900/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
          >
            Full event details &amp; rules
            <span aria-hidden="true">↗</span>
          </a>
          <a
            href="https://buymeacoffee.com/rukenshia"
            target="_blank"
            rel="noopener noreferrer"
            class="heading inline-flex items-center gap-2 border border-amber-200/35 bg-amber-400/15 px-4 py-2 text-sm font-semibold uppercase text-amber-50 shadow-lg backdrop-blur-sm transition hover:border-amber-200/60 hover:bg-amber-300/20 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <img src={bmcLogo} alt="" class="h-4 w-4" />
            Buy me a coffee
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            class="heading inline-flex items-center gap-2 border border-cyan-200/35 bg-cyan-950/45 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/90 shadow-lg backdrop-blur-sm transition hover:border-cyan-100/60 hover:bg-cyan-900/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
          >
            {@render githubMark()}
            View on GitHub
          </a>
        </div>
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
    ·
    <a
      href={GITHUB_URL}
      target="_blank"
      rel="noopener noreferrer"
      class="text-cyan-200/90 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-100"
    >
      Source on GitHub
    </a>
  </footer>
</div>

<style>
  .pennant {
    transform-origin: left center;
    animation: flutter 2.6s ease-in-out infinite;
  }

  @keyframes flutter {
    0%,
    100% {
      transform: skewY(0deg);
    }
    50% {
      transform: skewY(-5deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pennant {
      animation: none;
    }
  }
</style>
