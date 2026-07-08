<script lang="ts">
  import { onMount } from 'svelte';
  import '../app.css';

  import wallpaper from '$lib/assets/wallpaper.jpeg';
  import convoy from '$lib/assets/convoy.svg';

  const accessPassword = 'redacted';
  const accessStorageKey = 'wows-holiday-convoy:access-granted';

  let { children }: { children?: import('svelte').Snippet } = $props();
  let isReady = $state(false);
  let isAllowed = $state(false);
  let password = $state('');
  let loginError = $state('');

  onMount(() => {
    isAllowed = localStorage.getItem(accessStorageKey) === accessPassword;
    isReady = true;
  });

  function handleLogin(event: SubmitEvent) {
    event.preventDefault();

    if (password.trim() === accessPassword) {
      localStorage.setItem(accessStorageKey, accessPassword);
      isAllowed = true;
      password = '';
      loginError = '';
      return;
    }

    loginError = 'That password did not work.';
  }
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

  {#if isReady && isAllowed}
    <main class="relative z-10 flex-1 px-4 pb-16 pt-12 sm:px-8 lg:px-16">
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
        </header>

        {@render children?.()}
      </div>
    </main>

    <footer
      class="relative z-1 bg-cyan-950/85 px-4 py-6 text-center text-sm text-cyan-300/80"
    >
      Made by Rukenshia. This website is not affiliated with Wargaming.
    </footer>
  {:else}
    <main
      class="relative z-10 flex flex-1 items-center justify-center px-4 py-10"
    >
      <form
        class="w-full max-w-sm rounded-lg border border-cyan-100/20 bg-cyan-950/85 p-6 shadow-2xl shadow-cyan-950/50 backdrop-blur"
        onsubmit={handleLogin}
      >
        <img src={convoy} alt="" class="mx-auto h-32 object-contain" />
        <h1
          class="heading mt-4 text-center text-3xl font-bold uppercase tracking-normal text-white"
        >
          Holiday Convoy Planner
        </h1>
        <label
          for="access-password"
          class="mt-6 block text-sm font-semibold text-cyan-50"
        >
          Password
        </label>
        <input
          id="access-password"
          class="mt-2 w-full rounded-md border border-cyan-100/30 bg-cyan-950/70 px-3 py-2 text-cyan-50 outline-none transition focus:border-cyan-200 focus:ring-2 focus:ring-cyan-200/30"
          type="password"
          autocomplete="current-password"
          bind:value={password}
        />
        {#if loginError}
          <p class="mt-3 text-sm font-medium text-red-200">{loginError}</p>
        {/if}
        <button
          class="mt-5 w-full rounded-md bg-cyan-100 px-4 py-2 font-semibold text-cyan-950 transition hover:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-200 focus:ring-offset-2 focus:ring-offset-cyan-950"
          type="submit"
        >
          Enter
        </button>
      </form>
    </main>
  {/if}
</div>
