<script lang="ts">
  import { onMount } from 'svelte';
  import { slide } from 'svelte/transition';
  import coalIcon from '$lib/assets/coal.svg';
  import steelIcon from '$lib/assets/steel.svg';
  import researchPointsIcon from '$lib/assets/research_points.svg';
  import Box from '$lib/components/Box.svelte';
  import CurrencyInput from '$lib/components/CurrencyInput.svelte';
  import EventCountdown from '$lib/components/EventCountdown.svelte';
  import GoalReadout from '$lib/components/GoalReadout.svelte';
  import PlanComparison from '$lib/components/PlanComparison.svelte';
  import PlanTabs from '$lib/components/PlanTabs.svelte';
  import ResourceToggle from '$lib/components/ResourceToggle.svelte';
  import StatCard from '$lib/components/StatCard.svelte';
  import Title from '$lib/components/Title.svelte';
  import TokenBreakdownBar from '$lib/components/TokenBreakdownBar.svelte';
  import { earningDays, holidayConvoyEvent } from '$lib/calculator/event';
  import { formatNumber } from '$lib/calculator/format';
  import {
    calculateDailyTokens,
    projectHolidayConvoy
  } from '$lib/calculator/tokens';
  import {
    planColor,
    toProjectionInput,
    type BattleStyle
  } from '$lib/plans/model';
  import { planStore } from '$lib/plans/store.svelte';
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

  const sessionStorageKey = 'wows-holiday-convoy:wargaming-session';
  const realmStorageKey = 'wows-holiday-convoy:wargaming-realm';
  const daysOfWeek = [1, 2, 3, 4, 5, 6, 7];
  const battleStyles = [
    { id: 'casual', label: '1', note: 'battle/day', battles: 1 },
    { id: 'steady', label: '3', note: 'battles/day', battles: 3 },
    { id: 'max', label: '5+', note: 'battles/day', battles: 5 }
  ] satisfies {
    id: BattleStyle;
    label: string;
    note: string;
    battles: number;
  }[];

  let selectedBattlePeriod = $state<BattlePeriodDays>(30);
  let selectedRealm = $state<WowsRealm>('eu');
  let wargamingSession = $state<WargamingSession | null>(null);
  let battleAverage = $state<AverageBattlesResult | null>(null);
  let wargamingError = $state<string | null>(null);
  let isChoosingRealm = $state(false);
  let pendingRealmChoice = $state<WowsRealm | null>(null);
  let isConnecting = $state(false);
  let isFetchingBattleAverage = $state(false);

  let plan = $derived(planStore.active);
  let projection = $derived(
    projectHolidayConvoy(toProjectionInput(plan, planStore.goal))
  );

  $effect(() => {
    planStore.persist();
  });

  const connectedAccountName = $derived(
    wargamingSession === null
      ? null
      : (wargamingSession.nickname ?? `Account ${wargamingSession.accountId}`)
  );

  onMount(() => {
    planStore.load();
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
    isChoosingRealm = true;
    pendingRealmChoice = null;
    wargamingError = null;
  }

  async function openWargamingLogin(realm: WowsRealm): Promise<void> {
    isConnecting = true;
    wargamingError = null;
    localStorage.setItem(realmStorageKey, realm);

    try {
      const loginUrl = await createWargamingLoginUrl({
        realm,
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
      const tier = rewardTierForBattles(battleAverage.averageBattlesPerDay);
      planStore.active.dailyBattles = tier;
      planStore.active.battleStyle = battleStyleForTier(tier);
    } catch (error) {
      wargamingError = getErrorMessage(error);
    } finally {
      isFetchingBattleAverage = false;
    }
  }

  function disconnectWargaming(): void {
    clearSession();
    battleAverage = null;
    isChoosingRealm = false;
    pendingRealmChoice = null;
  }

  function cancelWargamingConnect(): void {
    isChoosingRealm = false;
    pendingRealmChoice = null;
    wargamingError = null;
  }

  function selectBattleStyle(style: BattleStyle): void {
    planStore.active.battleStyle = style;
    const preset = battleStyles.find((option) => option.id === style);
    if (preset !== undefined) {
      planStore.active.dailyBattles = preset.battles;
    }
  }

  function updateBattlePeriod(event: Event): void {
    selectedBattlePeriod = Number(
      (event.currentTarget as HTMLSelectElement).value
    ) as BattlePeriodDays;
  }

  async function selectWargamingRealm(realm: WowsRealm): Promise<void> {
    pendingRealmChoice = realm;
    selectedRealm = realm;
    localStorage.setItem(realmStorageKey, realm);
    clearSession();
    battleAverage = null;
    await openWargamingLogin(realm);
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

  function rewardTierForBattles(battles: number): number {
    if (battles >= 5) {
      return 5;
    }
    if (battles >= 3) {
      return 3;
    }
    return 1;
  }

  function battleStyleForTier(tier: number): BattleStyle {
    if (tier >= 5) {
      return 'max';
    }
    if (tier >= 3) {
      return 'steady';
    }
    return 'casual';
  }

  function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Wargaming request failed.';
  }

  function dailyTokenPayoff(battles: number): string {
    return `${formatNumber(calculateDailyTokens(battles))} tokens/day`;
  }

  function mobileGoalLabel(): string {
    if (!planStore.goal.enabled || projection.goal === null) {
      return 'Projected by event end';
    }
    if (projection.goal.status === 'covered') {
      return 'Goal already covered';
    }
    if (projection.goal.status === 'short') {
      return `${formatNumber(projection.goal.shortfallTokens)} short of goal`;
    }
    return 'On track for your goal';
  }

  function scrollToResults(): void {
    document
      .getElementById('results')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
</script>

<div class="space-y-6">
  <EventCountdown />

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
    <section class="space-y-6">
      <!-- Global goal -->
      <Box variant="subtle" padding="p-5 sm:p-6">
        <label class="flex items-start gap-3 text-cyan-50">
          <input
            type="checkbox"
            bind:checked={planStore.goal.enabled}
            class="mt-1 h-4 w-4 accent-cyan-200"
          />
          <span>
            <span class="heading font-semibold uppercase">Set a token goal</span
            >
            <span class="block text-sm text-cyan-50/60">
              Optional. We'll tell you when you'll reach it at your pace.
            </span>
          </span>
        </label>

        {#if planStore.goal.enabled}
          <div class="mt-4 sm:max-w-xs" transition:slide={{ duration: 200 }}>
            <CurrencyInput
              id="target-tokens"
              label="Target tokens"
              bind:value={planStore.goal.targetTokens}
              min={0}
              step={1000}
              help="How many tokens you want after optional spending."
            />
          </div>
        {/if}
      </Box>

      <PlanTabs />

      <!-- Step 1: Your pace -->
      <Box variant="light" padding="p-5 sm:p-7">
        <Title>
          Token Planner
          {#snippet subtitle()}
            Set how you play and see projected tokens by event end.
          {/snippet}
        </Title>

        <div class="mt-6 space-y-5 border-t border-white/15 pt-6">
          <div>
            <div
              class="heading mb-3 text-sm font-semibold uppercase text-cyan-100/80"
            >
              Battles per day
            </div>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {#each battleStyles as style (style.id)}
                <button
                  type="button"
                  class={`border px-3 py-3 text-center transition ${plan.battleStyle === style.id ? 'border-cyan-200 bg-cyan-200 text-slate-950' : 'border-white/20 bg-slate-950/35 text-cyan-50 hover:bg-white/10'}`}
                  onclick={() => selectBattleStyle(style.id)}
                >
                  <span class="block text-2xl font-bold">{style.label}</span>
                  <span class="block text-sm opacity-75">{style.note}</span>
                  <span
                    class={`mt-1 block text-xs font-semibold ${plan.battleStyle === style.id ? 'text-slate-950/70' : 'text-cyan-200/80'}`}
                  >
                    {dailyTokenPayoff(style.battles)}
                  </span>
                </button>
              {/each}
            </div>
          </div>

          <div class="grid grid-cols-1 gap-5">
            <div>
              <div
                class="heading mb-2 flex items-center justify-between text-sm font-semibold uppercase text-cyan-100/80"
              >
                <span>Days you can play</span>
                <span
                  class="flex border border-white/20 text-[0.7rem] tracking-wide"
                >
                  <button
                    type="button"
                    class={`px-2 py-1 transition ${plan.paceMode === 'perWeek' ? 'bg-cyan-200 text-slate-950' : 'text-cyan-50/70 hover:bg-white/10'}`}
                    onclick={() => (plan.paceMode = 'perWeek')}
                  >
                    Per week
                  </button>
                  <button
                    type="button"
                    class={`px-2 py-1 transition ${plan.paceMode === 'total' ? 'bg-cyan-200 text-slate-950' : 'text-cyan-50/70 hover:bg-white/10'}`}
                    onclick={() => (plan.paceMode = 'total')}
                  >
                    Total
                  </button>
                </span>
              </div>

              {#if plan.paceMode === 'perWeek'}
                <div class="grid grid-cols-7 gap-1.5">
                  {#each daysOfWeek as day (day)}
                    <button
                      type="button"
                      class={`border py-3 text-sm font-semibold transition ${plan.daysPerWeek === day ? 'border-cyan-200 bg-cyan-200 text-slate-950' : 'border-white/20 bg-slate-950/45 text-cyan-50 hover:bg-white/10'}`}
                      onclick={() => (plan.daysPerWeek = day)}
                    >
                      {day}
                    </button>
                  {/each}
                </div>
                <span class="mt-1 block text-sm text-cyan-50/55">
                  Days per week you'll actually play.
                </span>
              {:else}
                <CurrencyInput
                  id="total-days"
                  label="Total play-days"
                  bind:value={plan.totalDays}
                  min={0}
                  step={1}
                  max={earningDays}
                  help={`Up to ${formatNumber(earningDays)} earning days remain.`}
                  hideLabel
                />
              {/if}
            </div>
          </div>

          <!-- Inline Wargaming shortcut -->
          <div class="border border-white/15 bg-slate-950/30 p-4">
            <div
              class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div class="heading font-semibold uppercase text-cyan-50">
                  Use recent average
                </div>
                <div class="mt-1 text-sm text-cyan-50/60">
                  Connect your Wargaming account to see your recent battle
                  average.
                </div>
              </div>
              <div class="flex shrink-0 gap-2">
                {#if wargamingSession === null && !isChoosingRealm}
                  <button
                    class="heading border border-cyan-100/25 bg-cyan-200/15 px-4 py-2 text-sm font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25 disabled:cursor-wait disabled:opacity-60"
                    type="button"
                    onclick={connectWargaming}
                    disabled={isConnecting}
                  >
                    Connect Account
                  </button>
                {:else if wargamingSession !== null}
                  <button
                    class="heading border border-cyan-100/25 bg-cyan-200 px-4 py-2 text-sm font-semibold uppercase text-slate-950 transition hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-60"
                    type="button"
                    onclick={fetchBattleAverage}
                    disabled={isFetchingBattleAverage}
                  >
                    {isFetchingBattleAverage ? 'Fetching...' : 'Use average'}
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
            </div>

            {#if wargamingSession === null && isChoosingRealm}
              <div
                class="mt-4 border-t border-white/10 pt-4"
                transition:slide={{ duration: 200 }}
              >
                <div>
                  <div
                    class="heading mb-2 text-sm font-semibold uppercase text-cyan-100/85"
                  >
                    Which region is your account on?
                  </div>
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {#each wowsRealmOptions as option (option.value)}
                      <button
                        class={`border px-3 py-3 text-sm font-semibold transition ${pendingRealmChoice === option.value ? 'border-cyan-200 bg-cyan-200 text-slate-950' : 'border-white/20 bg-slate-950/45 text-cyan-50 hover:bg-white/10'}`}
                        type="button"
                        onclick={() => selectWargamingRealm(option.value)}
                        disabled={isConnecting}
                      >
                        {option.label}
                      </button>
                    {/each}
                  </div>
                </div>

                <div class="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    class="heading border border-cyan-100/20 bg-white/5 px-4 py-2 text-sm font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
                    type="button"
                    onclick={cancelWargamingConnect}
                    disabled={isConnecting}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            {/if}

            {#if connectedAccountName !== null}
              <p class="mt-3 text-sm text-cyan-50/65">
                Connected as {connectedAccountName}.
              </p>
            {/if}
            {#if battleAverage !== null}
              <p class="mt-1 text-sm text-cyan-50/65">
                You played {battleAverage.totalBattles} battles over the last
                {battleAverage.days} days. The {plan.dailyBattles === 5
                  ? '5+'
                  : plan.dailyBattles}
                daily battles option was applied automatically.
              </p>
            {/if}
            {#if wargamingError !== null}
              <p class="mt-1 text-sm font-semibold text-amber-200">
                {wargamingError}
              </p>
            {/if}

            {#if wargamingSession !== null}
              <details class="mt-3 border-t border-white/10 pt-3">
                <summary
                  class="cursor-pointer text-sm font-semibold text-cyan-50/75"
                >
                  Account settings
                </summary>
                <div class="mt-3">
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
            {/if}
          </div>
        </div>
      </Box>

      <!-- Resources -->
      <Box variant="dark" padding="p-5 sm:p-6">
        <Title size="text-2xl sm:text-3xl">
          Resource Conversion
          {#snippet subtitle()}
            Select how many resources you want to convert into tokens.
          {/snippet}
        </Title>

        <div class="mt-5 overflow-hidden border border-white/15">
          <div
            class="heading hidden grid-cols-[minmax(11rem,1.1fr)_minmax(9rem,0.8fr)_minmax(13rem,1fr)_minmax(9rem,0.8fr)] gap-4 border-b border-white/15 bg-white/[0.04] px-5 py-3 text-xs font-semibold uppercase text-cyan-100/65 sm:grid"
          >
            <span>Resource</span>
            <span>Rate</span>
            <span>Amount</span>
            <span>Tokens</span>
          </div>
          <ResourceToggle
            id="coal"
            icon={coalIcon}
            label="Coal"
            unit="coal"
            inputLabel="Coal to spend"
            help="10 coal gives 3 tokens, capped at 650,000 coal."
            conversion={holidayConvoyEvent.resourceConversions.coal}
            step={5000}
            bind:value={plan.coal}
          />
          <div class="border-t border-white/10">
            <ResourceToggle
              id="steel"
              icon={steelIcon}
              label="Steel"
              unit="steel"
              inputLabel="Steel to spend"
              help="1 steel gives 3 tokens, starting at 500 steel."
              conversion={holidayConvoyEvent.resourceConversions.steel}
              step={500}
              bind:value={plan.steel}
            />
          </div>
          <div class="border-t border-white/10">
            <ResourceToggle
              id="research-points"
              label="Research points"
              unit="research points"
              icon={researchPointsIcon}
              inputLabel="Research points to spend"
              help="2 research points give 3 tokens, starting at 1,000 points."
              conversion={holidayConvoyEvent.resourceConversions.researchPoints}
              step={1000}
              bind:value={plan.researchPoints}
            />
          </div>
        </div>
      </Box>

      <!-- Optional spending -->
      <Box variant="subtle" padding="p-5 sm:p-6">
        <Title size="text-2xl sm:text-3xl">
          Optional spending
          {#snippet subtitle()}
            Account for doubloon packs only if you plan to buy them.
          {/snippet}
        </Title>

        <div class="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <label class="flex items-start gap-3 text-cyan-50">
            <input
              type="checkbox"
              bind:checked={plan.includeDoubloonPacks}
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

          {#if plan.includeDoubloonPacks}
            <div transition:slide={{ duration: 200 }}>
              <CurrencyInput
                id="doubloon-packs"
                label="Doubloon packs"
                bind:value={plan.doubloonPacks}
                min={0}
                step={1}
                max={holidayConvoyEvent.doubloonPacks.length}
                help={`${holidayConvoyEvent.doubloonPacks.length} packs are configured for this event.`}
              />
            </div>
          {/if}
        </div>
      </Box>
    </section>

    <!-- Results -->
    <aside id="results" class="space-y-6 lg:sticky lg:top-6 lg:self-start">
      <Box
        variant={planStore.goal.enabled && projection.goal?.status === 'short'
          ? 'warning'
          : 'light'}
        padding="p-5"
      >
        <div
          class="heading flex items-center gap-2.5 text-xl font-bold uppercase text-white"
        >
          <span
            class="h-3 w-3 shrink-0 rounded-full"
            style={`background-color: ${planColor(plan)};`}
          ></span>
          {plan.name}
        </div>

        <div class="mt-4">
          <StatCard
            title="Projected by event end"
            value={projection.projectedTokens}
          />
        </div>

        {#if planStore.goal.enabled && projection.goal !== null}
          <div class="mt-4">
            <GoalReadout
              goal={projection.goal}
              targetTokens={planStore.goal.targetTokens}
              paceMode={plan.paceMode}
              effectivePlayDays={projection.effectivePlayDays}
            />
          </div>
        {/if}

        <div class="mt-5 border-t border-white/15 pt-5">
          <TokenBreakdownBar
            missionTokens={projection.missionTokens}
            resourceTokens={projection.resourceTokens}
            doubloonPackCost={projection.doubloonPackCost}
            net={projection.projectedTokens}
            netLabel="Projected tokens"
          />
          <div
            class="mt-3 flex items-center justify-between text-sm text-cyan-50/70"
          >
            <span>Credits if unused</span>
            <span class="font-semibold text-white"
              >{formatNumber(projection.leftoverCredits)}</span
            >
          </div>
        </div>
      </Box>
    </aside>
  </div>

  <PlanComparison />

  <!-- Spacer so the mobile summary bar never covers content -->
  <div class="h-20 lg:hidden" aria-hidden="true"></div>
</div>

<!-- Mobile sticky summary bar -->
<button
  type="button"
  onclick={scrollToResults}
  class="heading fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-cyan-200/30 bg-cyan-950/95 px-4 py-3 text-left backdrop-blur lg:hidden"
>
  <span>
    <span class="block text-xs font-semibold uppercase text-cyan-100/70">
      {mobileGoalLabel()}
    </span>
    <span class="block text-xl font-bold text-white">
      {formatNumber(projection.projectedTokens)}
    </span>
  </span>
  <span
    class="shrink-0 border border-cyan-200/40 bg-cyan-200/15 px-3 py-2 text-xs font-semibold uppercase text-cyan-50"
  >
    See details
  </span>
</button>
