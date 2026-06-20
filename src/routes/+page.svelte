<script lang="ts">
  import { onMount } from 'svelte';
  import coalIcon from '$lib/assets/coal.svg';
  import steelIcon from '$lib/assets/steel.svg';
  import Box from '$lib/components/Box.svelte';
  import CurrencyInput from '$lib/components/CurrencyInput.svelte';
  import StatCard from '$lib/components/StatCard.svelte';
  import Title from '$lib/components/Title.svelte';
  import { earningDays, holidayConvoyEvent } from '$lib/calculator/event';
  import { formatNumber } from '$lib/calculator/format';
  import {
    calculateHolidayConvoy,
    defaultCalculatorInput
  } from '$lib/calculator/tokens';
  import {
    battlePeriodOptions,
    cleanWargamingAuthUrl,
    createWargamingLoginUrl,
    fetchAverageBattlesPerDay,
    isWargamingSessionValid,
    parseWargamingSessionFromHref,
    WARGAMING_APPLICATION_ID,
    wowsRealmOptions,
    type AverageBattlesResult,
    type BattlePeriodDays,
    type WargamingSession,
    type WowsRealm
  } from '$lib/wargaming/battles';

  const sessionStorageKey = 'wows-holiday-convoy:wargaming-session';
  const realmStorageKey = 'wows-holiday-convoy:wargaming-realm';

  let dailyBattles = $state(defaultCalculatorInput.dailyBattles);
  let daysPlayed = $state(defaultCalculatorInput.daysPlayed);
  let coal = $state(defaultCalculatorInput.coal);
  let steel = $state(defaultCalculatorInput.steel);
  let researchPoints = $state(defaultCalculatorInput.researchPoints);
  let doubloonPacks = $state(defaultCalculatorInput.doubloonPacks);
  let selectedBattlePeriod = $state<BattlePeriodDays>(30);
  let selectedRealm = $state<WowsRealm>('eu');
  let wargamingSession = $state<WargamingSession | null>(null);
  let battleAverage = $state<AverageBattlesResult | null>(null);
  let wargamingError = $state<string | null>(null);
  let isConnecting = $state(false);
  let isFetchingBattleAverage = $state(false);

  let result = $derived(
    calculateHolidayConvoy({
      dailyBattles,
      daysPlayed,
      coal,
      steel,
      researchPoints,
      doubloonPacks
    })
  );

  const period = holidayConvoyEvent.earningPeriod;
  const maxDailyTokens =
    holidayConvoyEvent.dailyBattleRewards.at(-1)?.tokens ?? 0;
  const maxMissionTokens = maxDailyTokens * earningDays;
  const connectedAccountName = $derived(
    wargamingSession === null
      ? null
      : (wargamingSession.nickname ?? `Account ${wargamingSession.accountId}`)
  );

  onMount(() => {
    selectedRealm = readStoredRealm();
    const returnedSession = parseWargamingSessionFromHref(window.location.href);

    if (returnedSession !== null) {
      wargamingSession = returnedSession;
      saveSession(returnedSession);
      cleanAuthParams();
      return;
    }

    const storedSession = readStoredSession();
    if (isWargamingSessionValid(storedSession)) {
      wargamingSession = storedSession;
      return;
    }

    clearSession();
  });

  async function connectWargaming(): Promise<void> {
    isConnecting = true;
    wargamingError = null;
    localStorage.setItem(realmStorageKey, selectedRealm);

    try {
      const loginUrl = await createWargamingLoginUrl({
        realm: selectedRealm,
        redirectUri: getRedirectUri()
      });
      window.location.assign(loginUrl);
    } catch (error) {
      wargamingError = getErrorMessage(error);
      isConnecting = false;
    }
  }

  async function fetchBattleAverage(): Promise<void> {
    if (!isWargamingSessionValid(wargamingSession)) {
      clearSession();
      wargamingError = 'Connect Wargaming before fetching battle history.';
      return;
    }

    isFetchingBattleAverage = true;
    wargamingError = null;

    try {
      battleAverage = await fetchAverageBattlesPerDay({
        accountId: wargamingSession.accountId,
        accessToken: wargamingSession.accessToken,
        periodDays: selectedBattlePeriod,
        realm: selectedRealm
      });
      dailyBattles = roundToTenth(battleAverage.averageBattlesPerDay);
    } catch (error) {
      wargamingError = getErrorMessage(error);
    } finally {
      isFetchingBattleAverage = false;
    }
  }

  function disconnectWargaming(): void {
    clearSession();
    battleAverage = null;
  }

  function updateBattlePeriod(event: Event): void {
    selectedBattlePeriod = Number(
      (event.currentTarget as HTMLSelectElement).value
    ) as BattlePeriodDays;
  }

  function updateRealm(event: Event): void {
    const realm = (event.currentTarget as HTMLSelectElement).value;
    if (isWowsRealm(realm)) {
      selectedRealm = realm;
      localStorage.setItem(realmStorageKey, realm);
    }
  }

  function readStoredSession(): WargamingSession | null {
    try {
      const rawSession = localStorage.getItem(sessionStorageKey);
      return rawSession === null
        ? null
        : (JSON.parse(rawSession) as WargamingSession);
    } catch {
      return null;
    }
  }

  function saveSession(session: WargamingSession): void {
    localStorage.setItem(sessionStorageKey, JSON.stringify(session));
  }

  function clearSession(): void {
    wargamingSession = null;
    localStorage.removeItem(sessionStorageKey);
  }

  function readStoredRealm(): WowsRealm {
    const realm = localStorage.getItem(realmStorageKey);
    return isWowsRealm(realm) ? realm : 'eu';
  }

  function isWowsRealm(value: unknown): value is WowsRealm {
    return wowsRealmOptions.some((option) => option.value === value);
  }

  function getRedirectUri(): string {
    return cleanWargamingAuthUrl(window.location.href);
  }

  function cleanAuthParams(): void {
    window.history.replaceState(
      {},
      '',
      cleanWargamingAuthUrl(window.location.href)
    );
  }

  function roundToTenth(value: number): number {
    return Math.round(value * 10) / 10;
  }

  function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Wargaming request failed.';
  }
</script>

<div class="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
  <section class="space-y-8">
    <Box variant="light" padding="p-5 sm:p-7">
      <div
        class="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between"
      >
        <Title>
          Token Calculator
          {#snippet subtitle()}
            Earning period: August 1 to December 31 inclusive ({earningDays} days).
          {/snippet}
        </Title>
        <div class="w-full shrink-0 space-y-3 sm:w-80">
          <div class="grid grid-cols-2 gap-3">
            <label class="block">
              <span
                class="heading mb-2 block text-xs font-semibold uppercase text-cyan-100/75"
                >Region</span
              >
              <select
                value={selectedRealm}
                onchange={updateRealm}
                class="w-full border border-white/20 bg-slate-950/45 px-3 py-2 text-sm font-semibold text-white outline-none transition focus:border-cyan-200/80"
                disabled={wargamingSession !== null || isConnecting}
              >
                {#each wowsRealmOptions as option (option.value)}
                  <option value={option.value}>{option.label}</option>
                {/each}
              </select>
            </label>

            <label class="block">
              <span
                class="heading mb-2 block text-xs font-semibold uppercase text-cyan-100/75"
                >History</span
              >
              <select
                value={selectedBattlePeriod}
                onchange={updateBattlePeriod}
                class="w-full border border-white/20 bg-slate-950/45 px-3 py-2 text-sm font-semibold text-white outline-none transition focus:border-cyan-200/80"
              >
                {#each battlePeriodOptions as days (days)}
                  <option value={days}>{days} days</option>
                {/each}
              </select>
            </label>
          </div>

          <div class="flex flex-wrap gap-2">
            {#if wargamingSession === null}
              <button
                class="heading border border-cyan-100/25 bg-white/10 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/80 transition hover:bg-white/15 disabled:cursor-wait disabled:opacity-60"
                type="button"
                onclick={connectWargaming}
                disabled={isConnecting}
              >
                {isConnecting ? 'Opening...' : 'Connect Wargaming'}
              </button>
            {:else}
              <button
                class="heading border border-cyan-100/25 bg-cyan-200/15 px-4 py-2 text-sm font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/20 disabled:cursor-wait disabled:opacity-60"
                type="button"
                onclick={fetchBattleAverage}
                disabled={isFetchingBattleAverage}
              >
                {isFetchingBattleAverage ? 'Fetching...' : 'Fetch average'}
              </button>
              <button
                class="heading border border-cyan-100/20 bg-white/5 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
                type="button"
                onclick={disconnectWargaming}
              >
                Disconnect
              </button>
            {/if}
          </div>

          <div class="space-y-1 text-xs text-cyan-50/60">
            <p>
              App ID: {WARGAMING_APPLICATION_ID}
            </p>
            {#if connectedAccountName !== null}
              <p>Connected: {connectedAccountName}</p>
            {/if}
            {#if battleAverage !== null}
              <p>
                {battleAverage.totalBattles} battles over {battleAverage.days}
                days, average {battleAverage.averageBattlesPerDay.toFixed(1)}
                per day. Applied to Battles per day.
              </p>
            {/if}
            {#if wargamingError !== null}
              <p class="font-semibold text-amber-200">{wargamingError}</p>
            {/if}
          </div>
        </div>
      </div>

      <div class="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Mission tokens"
          value={result.missionTokens}
          note={`${formatNumber(maxMissionTokens)} theoretical max`}
        />
        <StatCard title="Resource tokens" value={result.totalResourceTokens} />
        <StatCard title="Gross tokens" value={result.grossTokens} />
        <StatCard
          title="Remaining tokens"
          value={result.remainingTokens}
          note={`${formatNumber(result.leftoverCredits)} credits if unspent`}
        />
      </div>
    </Box>

    <div class="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Box variant="dark" padding="p-5 sm:p-6">
        <div class="space-y-5">
          <Title size="text-2xl sm:text-3xl">
            Daily Missions
            {#snippet subtitle()}
              Choose the number of battles you expect to finish on each active
              day.
            {/snippet}
          </Title>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CurrencyInput
              id="daily-battles"
              label="Battles per day"
              bind:value={dailyBattles}
              min={0}
              max={5}
              help="Rewards cap at 5 battles."
            />
            <CurrencyInput
              id="days-played"
              label="Days played"
              bind:value={daysPlayed}
              min={0}
              max={earningDays}
              help={`${period.startsOn} through ${period.endsOn}.`}
            />
          </div>

          <div class="grid grid-cols-3 gap-3 text-center">
            {#each holidayConvoyEvent.dailyBattleRewards as tier (tier.battles)}
              <div
                class="bg-white/10 p-3 outline outline-1 -outline-offset-1 outline-white/15"
              >
                <div class="heading text-sm uppercase text-cyan-100/70">
                  {tier.battles} battles
                </div>
                <div class="mt-1 text-xl font-bold text-white">
                  {formatNumber(tier.tokens)}
                </div>
              </div>
            {/each}
          </div>
        </div>
      </Box>

      <Box variant="dark" padding="p-5 sm:p-6">
        <div class="space-y-5">
          <Title size="text-2xl sm:text-3xl">
            Resource Conversion
            {#snippet subtitle()}
              Enter how much you plan to convert. Coal is capped by the event.
            {/snippet}
          </Title>

          <div class="grid grid-cols-1 gap-4">
            <CurrencyInput
              id="coal"
              label="Coal"
              bind:value={coal}
              min={0}
              step={5000}
              max={holidayConvoyEvent.resourceConversions.coal
                .maximumResourceAmount}
              icon={coalIcon}
              help="10 Coal => 3 Tokens, max 650,000 Coal."
            />
            <CurrencyInput
              id="steel"
              label="Steel"
              bind:value={steel}
              min={0}
              step={500}
              icon={steelIcon}
              help="1 Steel => 3 Tokens."
            />
            <CurrencyInput
              id="research-points"
              label="Research Points"
              bind:value={researchPoints}
              min={0}
              step={1000}
              help="2 Research Points => 3 Tokens."
            />
          </div>
        </div>
      </Box>
    </div>

    <Box variant="subtle" padding="p-5 sm:p-6">
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_18rem]">
        <Title size="text-2xl sm:text-3xl">
          Spending Placeholders
          {#snippet subtitle()}
            Ship offers are typed but empty until final prices are available.
          {/snippet}
        </Title>

        <CurrencyInput
          id="doubloon-packs"
          label="Doubloon packs"
          bind:value={doubloonPacks}
          min={0}
          max={holidayConvoyEvent.doubloonPacks.length}
          help={`${formatNumber(holidayConvoyEvent.doubloonPackTokenCost)} Tokens each.`}
        />
      </div>
    </Box>
  </section>

  <aside class="space-y-6">
    <Box variant="warning" padding="p-5">
      <div class="heading text-xl font-bold uppercase text-white">
        Event Data
      </div>
      <dl class="mt-4 space-y-3 text-sm text-cyan-50/75">
        <div class="flex justify-between gap-4">
          <dt>Ships configured</dt>
          <dd class="font-semibold text-white">
            {holidayConvoyEvent.ships.length}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Doubloon packs</dt>
          <dd class="font-semibold text-white">
            {holidayConvoyEvent.doubloonPacks.length}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Leftover rate</dt>
          <dd class="font-semibold text-white">
            {formatNumber(holidayConvoyEvent.leftoverCreditRate)} credits/token
          </dd>
        </div>
      </dl>
    </Box>

    <Box variant="dark" padding="p-5">
      <div class="heading text-xl font-bold uppercase text-white">
        Token Breakdown
      </div>
      <dl class="mt-4 space-y-3 text-sm text-cyan-50/75">
        <div class="flex justify-between gap-4">
          <dt>Coal</dt>
          <dd class="font-semibold text-white">
            {formatNumber(result.resourceTokens.coal)}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Steel</dt>
          <dd class="font-semibold text-white">
            {formatNumber(result.resourceTokens.steel)}
          </dd>
        </div>
        <div class="flex justify-between gap-4">
          <dt>Research Points</dt>
          <dd class="font-semibold text-white">
            {formatNumber(result.resourceTokens.researchPoints)}
          </dd>
        </div>
        <div class="flex justify-between gap-4 border-t border-white/15 pt-3">
          <dt>Doubloon pack cost</dt>
          <dd class="font-semibold text-white">
            -{formatNumber(result.doubloonPackCost)}
          </dd>
        </div>
      </dl>
    </Box>
  </aside>
</div>
