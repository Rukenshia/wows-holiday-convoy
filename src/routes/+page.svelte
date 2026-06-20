<script lang="ts">
  import { onMount } from 'svelte';
  import coalIcon from '$lib/assets/coal.svg';
  import steelIcon from '$lib/assets/steel.svg';
  import Box from '$lib/components/Box.svelte';
  import CurrencyInput from '$lib/components/CurrencyInput.svelte';
  import Title from '$lib/components/Title.svelte';
  import { earningDays, holidayConvoyEvent } from '$lib/calculator/event';
  import { formatNumber } from '$lib/calculator/format';
  import {
    calculateHolidayConvoy,
    defaultCalculatorInput,
    getDefaultAvailableDays,
    planHolidayConvoyGoal,
    type TokenGoalPlan
  } from '$lib/calculator/tokens';
  import {
    battlePeriodOptions,
    cleanWargamingAuthUrl,
    createWargamingLoginUrl,
    fetchAverageBattlesPerDay,
    isWargamingSessionValid,
    parseWargamingSessionFromHref,
    wowsRealmOptions,
    type AverageBattlesResult,
    type BattlePeriodDays,
    type WargamingSession,
    type WowsRealm
  } from '$lib/wargaming/battles';

  type PlannerMode = 'target' | 'estimate';
  type BattleStyle = 'casual' | 'steady' | 'max' | 'custom';

  const sessionStorageKey = 'wows-holiday-convoy:wargaming-session';
  const realmStorageKey = 'wows-holiday-convoy:wargaming-realm';
  const defaultAvailableDays = getDefaultAvailableDays();
  const battleStyles = [
    { id: 'casual', label: 'Casual', note: '1 battle/day', battles: 1 },
    { id: 'steady', label: 'Steady', note: '3 battles/day', battles: 3 },
    { id: 'max', label: 'Max', note: '5 battles/day', battles: 5 },
    { id: 'custom', label: 'Custom', note: 'Your pace', battles: null }
  ] satisfies {
    id: BattleStyle;
    label: string;
    note: string;
    battles: number | null;
  }[];

  let plannerMode = $state<PlannerMode>('target');
  let targetTokens = $state(54000);
  let dailyBattles = $state(defaultCalculatorInput.dailyBattles);
  let daysPlayed = $state(defaultAvailableDays);
  let availableDays = $state(defaultAvailableDays);
  let battleStyle = $state<BattleStyle>('max');
  let coal = $state(defaultCalculatorInput.coal);
  let steel = $state(defaultCalculatorInput.steel);
  let researchPoints = $state(defaultCalculatorInput.researchPoints);
  let includeCoal = $state(false);
  let includeSteel = $state(false);
  let includeResearchPoints = $state(false);
  let includeDoubloonPacks = $state(false);
  let doubloonPacks = $state(defaultCalculatorInput.doubloonPacks);
  let selectedBattlePeriod = $state<BattlePeriodDays>(30);
  let selectedRealm = $state<WowsRealm>('eu');
  let wargamingSession = $state<WargamingSession | null>(null);
  let battleAverage = $state<AverageBattlesResult | null>(null);
  let wargamingError = $state<string | null>(null);
  let isConnecting = $state(false);
  let isFetchingBattleAverage = $state(false);

  let activeCoal = $derived(includeCoal ? coal : 0);
  let activeSteel = $derived(includeSteel ? steel : 0);
  let activeResearchPoints = $derived(
    includeResearchPoints ? researchPoints : 0
  );
  let activeDoubloonPacks = $derived(includeDoubloonPacks ? doubloonPacks : 0);
  let targetPlan = $derived(
    planHolidayConvoyGoal({
      targetTokens,
      availableDays,
      coal: activeCoal,
      steel: activeSteel,
      researchPoints: activeResearchPoints,
      doubloonPacks: activeDoubloonPacks
    })
  );
  let estimateResult = $derived(
    calculateHolidayConvoy({
      dailyBattles,
      daysPlayed,
      coal: activeCoal,
      steel: activeSteel,
      researchPoints: activeResearchPoints,
      doubloonPacks: activeDoubloonPacks
    })
  );

  const period = holidayConvoyEvent.earningPeriod;
  const maxMissionTokens =
    (holidayConvoyEvent.dailyBattleRewards.at(-1)?.tokens ?? 0) * earningDays;
  const connectedAccountName = $derived(
    wargamingSession === null
      ? null
      : (wargamingSession.nickname ?? `Account ${wargamingSession.accountId}`)
  );

  onMount(() => {
    const remainingDays = getDefaultAvailableDays();
    availableDays = remainingDays;
    daysPlayed = remainingDays;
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
      wargamingError = 'Connect Wargaming before using your recent average.';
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
      battleStyle = 'custom';
      plannerMode = 'estimate';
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

  function selectBattleStyle(style: BattleStyle): void {
    battleStyle = style;
    const preset = battleStyles.find((option) => option.id === style);
    if (preset?.battles !== null && preset?.battles !== undefined) {
      dailyBattles = preset.battles;
    }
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

  function getGoalSentence(plan: TokenGoalPlan): string {
    if (plan.status === 'covered') {
      return `Your selected resources already cover ${formatNumber(plan.targetTokens)} tokens. No extra battles are needed for this target.`;
    }

    if (plan.status === 'impossible') {
      return `This target is too high for the current inputs. Even at 5 battles/day for ${formatNumber(plan.availableDays)} days, you are short ${formatNumber(plan.missingTokens)} tokens.`;
    }

    const resourceCopy =
      plan.totalResourceTokens > 0
        ? ` Your resources cover ${formatNumber(plan.totalResourceTokens)} tokens first.`
        : '';

    return `To keep ${formatNumber(plan.targetTokens)} tokens, play ${formatNumber(plan.dailyBattles)} battles/day for ${formatNumber(plan.daysNeeded)} days.${resourceCopy}`;
  }
</script>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
  <section class="space-y-6">
    <Box variant="light" padding="p-5 sm:p-7">
      <div
        class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"
      >
        <Title>
          Token Planner
          {#snippet subtitle()}
            Start with the answer you want, or check a play plan you already
            have.
          {/snippet}
        </Title>

        <div
          class="grid grid-cols-2 border border-white/20 bg-slate-950/35 p-1 text-sm font-semibold text-cyan-50"
        >
          <button
            type="button"
            class={`px-4 py-3 transition ${plannerMode === 'target' ? 'bg-cyan-200 text-slate-950' : 'hover:bg-white/10'}`}
            onclick={() => (plannerMode = 'target')}
          >
            I want tokens
          </button>
          <button
            type="button"
            class={`px-4 py-3 transition ${plannerMode === 'estimate' ? 'bg-cyan-200 text-slate-950' : 'hover:bg-white/10'}`}
            onclick={() => (plannerMode = 'estimate')}
          >
            Check my plan
          </button>
        </div>
      </div>

      <div class="mt-6 border-t border-white/15 pt-6">
        {#if plannerMode === 'target'}
          <div
            class="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_14rem]"
          >
            <CurrencyInput
              id="target-tokens"
              label="Target tokens"
              bind:value={targetTokens}
              min={0}
              step={1000}
              help="How many tokens you want to have available after optional spending."
            />
            <CurrencyInput
              id="available-days"
              label="Days you can play"
              bind:value={availableDays}
              min={0}
              max={earningDays}
              help={`Defaults to the remaining ${period.startsOn} to ${period.endsOn} event days.`}
            />
          </div>

          <div
            class={`mt-5 border px-4 py-4 text-lg font-semibold ${targetPlan.status === 'impossible' ? 'border-amber-300/35 bg-amber-950/30 text-amber-50' : 'border-cyan-200/25 bg-cyan-200/10 text-cyan-50'}`}
          >
            {getGoalSentence(targetPlan)}
          </div>
        {:else}
          <div class="space-y-5">
            <div>
              <div
                class="heading mb-3 text-sm font-semibold uppercase text-cyan-100/80"
              >
                Battle style
              </div>
              <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
                {#each battleStyles as style (style.id)}
                  <button
                    type="button"
                    class={`border px-3 py-3 text-left transition ${battleStyle === style.id ? 'border-cyan-200 bg-cyan-200 text-slate-950' : 'border-white/20 bg-slate-950/35 text-cyan-50 hover:bg-white/10'}`}
                    onclick={() => selectBattleStyle(style.id)}
                  >
                    <span class="block font-semibold">{style.label}</span>
                    <span class="block text-sm opacity-75">{style.note}</span>
                  </button>
                {/each}
              </div>
            </div>

            <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <CurrencyInput
                id="daily-battles"
                label="Battles per day"
                bind:value={dailyBattles}
                min={0}
                max={5}
                step={0.1}
                help="Rewards cap at 5 battles/day."
              />
              <CurrencyInput
                id="days-played"
                label="Days you will play"
                bind:value={daysPlayed}
                min={0}
                max={earningDays}
                help={`The full event has ${earningDays} earning days.`}
              />
            </div>

            <div
              class="border border-cyan-200/25 bg-cyan-200/10 px-4 py-4 text-lg font-semibold text-cyan-50"
            >
              This plan leaves you with {formatNumber(
                estimateResult.remainingTokens
              )} tokens after optional spending.
            </div>
          </div>
        {/if}
      </div>
    </Box>

    <Box variant="dark" padding="p-5 sm:p-6">
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Title size="text-2xl sm:text-3xl">
          Resources
          {#snippet subtitle()}
            Turn on only the resources you are actually willing to spend.
          {/snippet}
        </Title>

        <div class="text-sm text-cyan-50/65">
          Resources reduce how much you need to play. Leave a switch off if you
          want to keep that currency.
        </div>
      </div>

      <div class="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div class="border border-white/15 bg-slate-950/30 p-4">
          <label class="flex items-start gap-3">
            <input
              type="checkbox"
              bind:checked={includeCoal}
              class="mt-1 h-4 w-4 accent-cyan-200"
            />
            <span>
              <span
                class="heading flex items-center gap-2 font-semibold uppercase text-cyan-50"
              >
                <img src={coalIcon} alt="" class="h-5 w-5 object-contain" />
                Use coal
              </span>
              <span class="mt-1 block text-sm text-cyan-50/60">
                10 coal gives 3 tokens, capped at 650,000 coal.
              </span>
            </span>
          </label>
          {#if includeCoal}
            <div class="mt-4">
              <CurrencyInput
                id="coal"
                label="Coal to spend"
                bind:value={coal}
                min={0}
                step={5000}
                max={holidayConvoyEvent.resourceConversions.coal
                  .maximumResourceAmount}
              />
            </div>
          {/if}
        </div>

        <div class="border border-white/15 bg-slate-950/30 p-4">
          <label class="flex items-start gap-3">
            <input
              type="checkbox"
              bind:checked={includeSteel}
              class="mt-1 h-4 w-4 accent-cyan-200"
            />
            <span>
              <span
                class="heading flex items-center gap-2 font-semibold uppercase text-cyan-50"
              >
                <img src={steelIcon} alt="" class="h-5 w-5 object-contain" />
                Use steel
              </span>
              <span class="mt-1 block text-sm text-cyan-50/60">
                1 steel gives 3 tokens, starting at 500 steel.
              </span>
            </span>
          </label>
          {#if includeSteel}
            <div class="mt-4">
              <CurrencyInput
                id="steel"
                label="Steel to spend"
                bind:value={steel}
                min={0}
                step={500}
              />
            </div>
          {/if}
        </div>

        <div class="border border-white/15 bg-slate-950/30 p-4">
          <label class="flex items-start gap-3">
            <input
              type="checkbox"
              bind:checked={includeResearchPoints}
              class="mt-1 h-4 w-4 accent-cyan-200"
            />
            <span>
              <span class="heading font-semibold uppercase text-cyan-50">
                Use research points
              </span>
              <span class="mt-1 block text-sm text-cyan-50/60">
                2 research points give 3 tokens, starting at 1,000 points.
              </span>
            </span>
          </label>
          {#if includeResearchPoints}
            <div class="mt-4">
              <CurrencyInput
                id="research-points"
                label="Research points to spend"
                bind:value={researchPoints}
                min={0}
                step={1000}
              />
            </div>
          {/if}
        </div>
      </div>
    </Box>

    <Box variant="subtle" padding="p-5 sm:p-6">
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div>
          <Title size="text-2xl sm:text-3xl">
            Optional Spending
            {#snippet subtitle()}
              Account for doubloon packs only if you plan to buy them.
            {/snippet}
          </Title>

          <label class="mt-5 flex items-start gap-3 text-cyan-50">
            <input
              type="checkbox"
              bind:checked={includeDoubloonPacks}
              class="mt-1 h-4 w-4 accent-cyan-200"
            />
            <span>
              <span class="font-semibold">I want to buy doubloon packs</span>
              <span class="block text-sm text-cyan-50/60">
                Each pack costs {formatNumber(
                  holidayConvoyEvent.doubloonPackTokenCost
                )} tokens.
              </span>
            </span>
          </label>
        </div>

        {#if includeDoubloonPacks}
          <CurrencyInput
            id="doubloon-packs"
            label="Doubloon packs"
            bind:value={doubloonPacks}
            min={0}
            max={holidayConvoyEvent.doubloonPacks.length}
            help={`${holidayConvoyEvent.doubloonPacks.length} packs are configured for this event.`}
          />
        {/if}
      </div>
    </Box>

    <Box variant="dark" padding="p-5 sm:p-6">
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Title size="text-2xl sm:text-3xl">
          Use My Recent Average
          {#snippet subtitle()}
            Optional shortcut: import your recent battles/day instead of typing
            it.
          {/snippet}
        </Title>

        <div class="space-y-3">
          {#if wargamingSession === null}
            <button
              class="heading w-full border border-cyan-100/25 bg-cyan-200/15 px-4 py-3 text-sm font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/20 disabled:cursor-wait disabled:opacity-60"
              type="button"
              onclick={connectWargaming}
              disabled={isConnecting}
            >
              {isConnecting ? 'Opening Wargaming...' : 'Connect Wargaming'}
            </button>
          {:else}
            <button
              class="heading w-full border border-cyan-100/25 bg-cyan-200 px-4 py-3 text-sm font-semibold uppercase text-slate-950 transition hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-60"
              type="button"
              onclick={fetchBattleAverage}
              disabled={isFetchingBattleAverage}
            >
              {isFetchingBattleAverage
                ? 'Fetching average...'
                : 'Use recent average'}
            </button>
            <button
              class="heading w-full border border-cyan-100/20 bg-white/5 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
              type="button"
              onclick={disconnectWargaming}
            >
              Disconnect
            </button>
          {/if}

          {#if connectedAccountName !== null}
            <p class="text-sm text-cyan-50/65">
              Connected as {connectedAccountName}.
            </p>
          {/if}
          {#if battleAverage !== null}
            <p class="text-sm text-cyan-50/65">
              Applied {battleAverage.averageBattlesPerDay.toFixed(1)}
              battles/day from your last {battleAverage.days} days.
            </p>
          {/if}
          {#if wargamingError !== null}
            <p class="text-sm font-semibold text-amber-200">{wargamingError}</p>
          {/if}
        </div>
      </div>

      <details class="mt-5 border-t border-white/15 pt-4">
        <summary class="cursor-pointer text-sm font-semibold text-cyan-50/80">
          Account settings
        </summary>
        <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              >History window</span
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
      </details>
    </Box>
  </section>

  <aside class="space-y-6 lg:sticky lg:top-6 lg:self-start">
    <Box
      variant={plannerMode === 'target' && targetPlan.status === 'impossible'
        ? 'warning'
        : 'light'}
      padding="p-5"
    >
      <div class="heading text-xl font-bold uppercase text-white">
        Your Plan
      </div>

      {#if plannerMode === 'target'}
        <div class="mt-4">
          <div class="text-sm font-semibold uppercase text-cyan-100/70">
            {targetPlan.status === 'impossible'
              ? 'Still missing'
              : 'Tokens available'}
          </div>
          <div class="mt-1 text-4xl font-bold text-white">
            {targetPlan.status === 'impossible'
              ? formatNumber(targetPlan.missingTokens)
              : formatNumber(targetPlan.remainingTokens)}
          </div>
        </div>

        <dl class="mt-5 space-y-3 text-sm text-cyan-50/75">
          <div class="flex justify-between gap-4">
            <dt>Target</dt>
            <dd class="font-semibold text-white">
              {formatNumber(targetPlan.targetTokens)}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Play needed</dt>
            <dd class="text-right font-semibold text-white">
              {#if targetPlan.status === 'covered'}
                None
              {:else}
                {targetPlan.dailyBattles}/day for {targetPlan.daysNeeded} days
              {/if}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Mission tokens</dt>
            <dd class="font-semibold text-white">
              {formatNumber(targetPlan.missionTokens)}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Resources</dt>
            <dd class="font-semibold text-white">
              {formatNumber(targetPlan.totalResourceTokens)}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Doubloon packs</dt>
            <dd class="font-semibold text-white">
              -{formatNumber(targetPlan.doubloonPackCost)}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-t border-white/15 pt-3">
            <dt>{targetPlan.status === 'impossible' ? 'Missing' : 'Extra'}</dt>
            <dd class="font-semibold text-white">
              {formatNumber(
                targetPlan.status === 'impossible'
                  ? targetPlan.missingTokens
                  : targetPlan.leftoverTokens
              )}
            </dd>
          </div>
        </dl>
      {:else}
        <div class="mt-4">
          <div class="text-sm font-semibold uppercase text-cyan-100/70">
            Tokens available
          </div>
          <div class="mt-1 text-4xl font-bold text-white">
            {formatNumber(estimateResult.remainingTokens)}
          </div>
        </div>

        <dl class="mt-5 space-y-3 text-sm text-cyan-50/75">
          <div class="flex justify-between gap-4">
            <dt>Mission tokens</dt>
            <dd class="font-semibold text-white">
              {formatNumber(estimateResult.missionTokens)}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Resources</dt>
            <dd class="font-semibold text-white">
              {formatNumber(estimateResult.totalResourceTokens)}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Doubloon packs</dt>
            <dd class="font-semibold text-white">
              -{formatNumber(estimateResult.doubloonPackCost)}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-t border-white/15 pt-3">
            <dt>Credits if unused</dt>
            <dd class="font-semibold text-white">
              {formatNumber(estimateResult.leftoverCredits)}
            </dd>
          </div>
        </dl>
      {/if}

      <details class="mt-5 border-t border-white/15 pt-4">
        <summary class="cursor-pointer text-sm font-semibold text-cyan-50/80">
          Event rules
        </summary>
        <dl class="mt-4 space-y-3 text-sm text-cyan-50/70">
          <div class="flex justify-between gap-4">
            <dt>Earning days</dt>
            <dd class="font-semibold text-white">{earningDays}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Battle max</dt>
            <dd class="font-semibold text-white">
              {formatNumber(maxMissionTokens)}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Coal cap</dt>
            <dd class="font-semibold text-white">650,000</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt>Leftovers</dt>
            <dd class="font-semibold text-white">
              {formatNumber(holidayConvoyEvent.leftoverCreditRate)} credits/token
            </dd>
          </div>
        </dl>
      </details>
    </Box>
  </aside>
</div>
