<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { slide } from 'svelte/transition';
  import coalIcon from '$lib/assets/coal.svg';
  import steelIcon from '$lib/assets/steel.svg';
  import researchPointsIcon from '$lib/assets/research_points.svg';
  import dubloonIcon from '$lib/assets/dubloon.svg';
  import Box from '$lib/components/Box.svelte';
  import CurrencyInput from '$lib/components/CurrencyInput.svelte';
  import CurrentTokenBalance from '$lib/components/CurrentTokenBalance.svelte';
  import EventCountdown from '$lib/components/EventCountdown.svelte';
  import ImportPlanModal from '$lib/components/ImportPlanModal.svelte';
  import PlanDock from '$lib/components/PlanDock.svelte';
  import PlanStatusBar from '$lib/components/PlanStatusBar.svelte';
  import PurchaseToggle from '$lib/components/PurchaseToggle.svelte';
  import ResourceToggle from '$lib/components/ResourceToggle.svelte';
  import ShareLinkModal from '$lib/components/ShareLinkModal.svelte';
  import ShipPurchaseToggle from '$lib/components/ShipPurchaseToggle.svelte';
  import Title from '$lib/components/Title.svelte';
  import { holidayConvoyEvent } from '$lib/calculator/event';
  import { shortcutValue } from '$lib/calculator/conversion-shortcuts';
  import { formatNumber } from '$lib/calculator/format';
  import { goalCost as calculateGoalCost } from '$lib/calculator/recommendations';
  import {
    calculateDailyTokens,
    getDefaultAvailableDays,
    projectHolidayConvoy,
    type ScheduledPurchase
  } from '$lib/calculator/tokens';
  import {
    readDisclosureOpen,
    writeDisclosureOpen
  } from '$lib/persistent-ui-state';
  import {
    battleStylePresets,
    createPlan,
    nextColorIndex,
    planColor,
    toProjectionInput,
    type BattleStyle,
    type PlanInputs
  } from '$lib/plans/model';
  import { decodeSharedPlan } from '$lib/plans/share';
  import { shareUi } from '$lib/plans/share-ui.svelte';
  import { planStore } from '$lib/plans/store.svelte';
  import { tokenBalanceStore } from '$lib/token-balance.svelte';
  import {
    shipShopOffers,
    type ShipShopOffer
  } from '$lib/shop/generated-ship-offers';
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
  // Re-enable when Wargaming's stats-by-date API is reliable again.
  const battleAverageImportEnabled = false;
  const daysOfWeek = [1, 2, 3, 4, 5, 6, 7];
  const availableDays = getDefaultAvailableDays();
  const shipOfferGroups = groupShipOffersByUpdate(shipShopOffers);

  let selectedBattlePeriod = $state<BattlePeriodDays>(30);
  let selectedRealm = $state<WowsRealm>('eu');
  let wargamingSession = $state<WargamingSession | null>(null);
  let battleAverage = $state<AverageBattlesResult | null>(null);
  let wargamingError = $state<string | null>(null);
  let isChoosingRealm = $state(false);
  let pendingRealmChoice = $state<WowsRealm | null>(null);
  let isConnecting = $state(false);
  let isFetchingBattleAverage = $state(false);
  let showAccountSettings = $state(false);
  let mobileDockOpen = $state(false);
  let sharedPlanPreview = $state<{ name: string; inputs: PlanInputs } | null>(
    null
  );
  let dockElement = $state<HTMLElement | undefined>(undefined);
  let dockTopSentinel = $state<HTMLElement | undefined>(undefined);
  let shipGroupOpen = $state<Record<string, boolean>>({});
  let otherSectionOpen = $state(false);
  let purchaseDisclosureReady = $state(false);
  let purchaseDisclosureInitialized = $state(false);

  let plan = $derived(planStore.active);
  let projection = $derived(
    projectHolidayConvoy(
      toProjectionInput(plan, tokenBalanceStore.currentTokens)
    )
  );
  let activeGoalCost = $derived(calculateGoalCost(plan));
  let activeGoalGap = $derived(
    Math.max(0, activeGoalCost - projection.grossTokens)
  );
  let activeGoalCovered = $derived(activeGoalCost > 0 && activeGoalGap === 0);
  let activeGoalSpare = $derived(
    activeGoalCost > 0
      ? Math.max(0, projection.grossTokens - activeGoalCost)
      : 0
  );
  let canConvertAll = $derived(
    (plan.ownedCoal !== null &&
      shortcutValue(
        plan.ownedCoal,
        'max',
        holidayConvoyEvent.resourceConversions.coal
      ) > 0) ||
      (plan.ownedSteel !== null &&
        shortcutValue(
          plan.ownedSteel,
          'max',
          holidayConvoyEvent.resourceConversions.steel
        ) > 0) ||
      (plan.ownedResearchPoints !== null &&
        shortcutValue(
          plan.ownedResearchPoints,
          'max',
          holidayConvoyEvent.resourceConversions.researchPoints
        ) > 0)
  );
  let doubloonPackSchedule = $derived(
    projection.purchaseSchedule.purchases.filter(
      (purchase) => purchase.kind === 'doubloonPack'
    )
  );
  let selectedShipOffers = $derived(
    plan.selectedShipIds.flatMap((id) => {
      const offer = shipShopOffers.find((candidate) => candidate.id === id);
      return offer === undefined ? [] : [offer];
    })
  );

  // Re-initialize purchase groups on plan changes; stored disclosure state wins,
  // otherwise selected/default groups start open.
  $effect(() => {
    void planStore.activeId;
    void purchaseDisclosureReady;
    untrack(() => {
      const selected = planStore.active.selectedShipIds;
      const open: Record<string, boolean> = {};
      shipOfferGroups.forEach((group, index) => {
        const defaultOpen =
          index === 0 ||
          group.offers.some((offer) => selected.includes(offer.id));
        open[group.availableUpdate] = purchaseDisclosureReady
          ? readDisclosureOpen(
              shipGroupDisclosureKey(group.availableUpdate),
              defaultOpen
            )
          : defaultOpen;
      });
      shipGroupOpen = open;
      const defaultOtherOpen = planStore.active.doubloonPacks > 0;
      otherSectionOpen = purchaseDisclosureReady
        ? readDisclosureOpen(otherDisclosureKey, defaultOtherOpen)
        : defaultOtherOpen;
      purchaseDisclosureInitialized = purchaseDisclosureReady;
    });
  });

  function selectedCountInGroup(offers: ShipShopOffer[]): number {
    return offers.filter((offer) => plan.selectedShipIds.includes(offer.id))
      .length;
  }

  function groupShipOffersByUpdate(
    offers: readonly ShipShopOffer[]
  ): { availableUpdate: string; offers: ShipShopOffer[] }[] {
    const groups: { availableUpdate: string; offers: ShipShopOffer[] }[] = [];

    for (const offer of offers) {
      const group = groups.find(
        (candidate) => candidate.availableUpdate === offer.availableUpdate
      );
      if (group === undefined) {
        groups.push({
          availableUpdate: offer.availableUpdate,
          offers: [offer]
        });
      } else {
        group.offers.push(offer);
      }
    }

    return groups;
  }

  function shipUpdateHeadingId(update: string): string {
    return `ship-update-${update.replace(/\./g, '-')}`;
  }

  function shipGroupDisclosureKey(update: string): string {
    return `purchase:ship-group:${update}`;
  }

  const otherDisclosureKey = 'purchase:other';

  $effect(() => {
    planStore.persist();
  });

  $effect(() => {
    void tokenBalanceStore.currentTokens;
    tokenBalanceStore.persist();
  });

  $effect(() => {
    plan.includeDoubloonPacks = plan.doubloonPacks > 0;
  });

  const connectedAccountName = $derived(
    wargamingSession === null
      ? null
      : (wargamingSession.nickname ?? `Account ${wargamingSession.accountId}`)
  );

  onMount(() => {
    planStore.load();
    tokenBalanceStore.load();
    purchaseDisclosureReady = true;
    selectedRealm = readStoredRealm();
    handleSharedPlanFromHref();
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

  function handleSharedPlanFromHref(): void {
    const url = new URL(window.location.href);
    const shared = url.searchParams.get('share');
    if (shared === null) {
      return;
    }

    url.searchParams.delete('share');
    window.history.replaceState({}, '', url.toString());

    sharedPlanPreview = decodeSharedPlan(shared);
  }

  function importSharedPlan(): void {
    if (sharedPlanPreview === null || !planStore.canAdd) {
      return;
    }

    const imported = createPlan(
      sharedPlanPreview.name,
      nextColorIndex(planStore.plans),
      sharedPlanPreview.inputs
    );
    planStore.plans.push(imported);
    planStore.setActive(imported.id);
    sharedPlanPreview = null;
  }

  function dismissSharedPlan(): void {
    sharedPlanPreview = null;
  }

  function toggleWargamingConnect(): void {
    isChoosingRealm = !isChoosingRealm;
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
    showAccountSettings = false;
  }

  function selectBattleStyle(style: BattleStyle): void {
    planStore.active.battleStyle = style;
    const preset = battleStylePresets.find((option) => option.id === style);
    if (preset !== undefined) {
      planStore.active.dailyBattles = preset.battles;
    }
  }

  function convertAll(): void {
    const conversions = holidayConvoyEvent.resourceConversions;
    if (plan.ownedCoal !== null && plan.ownedCoal > 0) {
      plan.coal = shortcutValue(plan.ownedCoal, 'max', conversions.coal);
    }
    if (plan.ownedSteel !== null && plan.ownedSteel > 0) {
      plan.steel = shortcutValue(plan.ownedSteel, 'max', conversions.steel);
    }
    if (plan.ownedResearchPoints !== null && plan.ownedResearchPoints > 0) {
      plan.researchPoints = shortcutValue(
        plan.ownedResearchPoints,
        'max',
        conversions.researchPoints
      );
    }
  }

  function toggleShipPurchase(shipId: number): void {
    if (planStore.active.selectedShipIds.includes(shipId)) {
      planStore.active.selectedShipIds =
        planStore.active.selectedShipIds.filter((id) => id !== shipId);
    } else {
      planStore.active.selectedShipIds = [
        ...planStore.active.selectedShipIds,
        shipId
      ];
    }
  }

  function saveShipGroupOpen(update: string, event: Event): void {
    if (!purchaseDisclosureInitialized) {
      return;
    }

    writeDisclosureOpen(
      shipGroupDisclosureKey(update),
      (event.currentTarget as HTMLDetailsElement).open
    );
  }

  function saveOtherSectionOpen(event: Event): void {
    if (!purchaseDisclosureInitialized) {
      return;
    }

    writeDisclosureOpen(
      otherDisclosureKey,
      (event.currentTarget as HTMLDetailsElement).open
    );
  }

  function scheduleForShip(shipId: number): ScheduledPurchase | null {
    return (
      projection.purchaseSchedule.purchases.find(
        (purchase) => purchase.key === `ship-${shipId}`
      ) ?? null
    );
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
    return `${formatNumber(calculateDailyTokens(battles))} tokens`;
  }
</script>

{#snippet stepBadge(step: number)}
  <span
    class="heading mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-200 text-base font-bold text-slate-950"
  >
    {step}
  </span>
{/snippet}

{#snippet groupChevron()}
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 20 20"
    fill="currentColor"
    class="h-3.5 w-3.5 text-cyan-50/60 transition-transform group-open:rotate-180"
    aria-hidden="true"
  >
    <path
      fill-rule="evenodd"
      d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
      clip-rule="evenodd"
    />
  </svg>
{/snippet}

<div class="space-y-6">
  <EventCountdown />

  <CurrentTokenBalance />

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
    <section class="space-y-6">
      <!-- Step 1: goals -->
      <Box variant="light" padding="p-5 sm:p-7">
        <div class="flex items-start gap-3">
          {@render stepBadge(1)}
          <Title size="text-2xl sm:text-3xl">
            What do you want to buy?
            {#snippet subtitle()}
              Pick your convoy goals first.
            {/snippet}
          </Title>
        </div>

        {#if selectedShipOffers.length > 0}
          <div class="mt-4 flex flex-wrap gap-2">
            {#each selectedShipOffers as offer (offer.id)}
              <span
                class="flex items-center gap-2 border border-cyan-200/40 bg-cyan-200/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-50"
              >
                {offer.name}
                <span class="text-cyan-50/55">
                  {formatNumber(offer.tokenCost)}
                </span>
                <button
                  type="button"
                  class="text-cyan-50/50 transition hover:text-cyan-50"
                  onclick={() => toggleShipPurchase(offer.id)}
                  aria-label={`Remove ${offer.name}`}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    class="h-3 w-3"
                    aria-hidden="true"
                  >
                    <path
                      d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
                    />
                  </svg>
                </button>
              </span>
            {/each}
          </div>
        {/if}

        {#if shipOfferGroups.length > 0}
          <div class="mt-5 space-y-5">
            {#each shipOfferGroups as group (group.availableUpdate)}
              {@const selectedInGroup = selectedCountInGroup(group.offers)}
              <details
                class="group space-y-3"
                bind:open={shipGroupOpen[group.availableUpdate]}
                ontoggle={(event) =>
                  saveShipGroupOpen(group.availableUpdate, event)}
              >
                <summary
                  class="grid cursor-pointer list-none grid-cols-[minmax(1rem,1fr)_auto_minmax(1rem,1fr)] items-center gap-3 [&::-webkit-details-marker]:hidden"
                >
                  <hr class="border-0 border-t border-cyan-100/20" />
                  <h3
                    id={shipUpdateHeadingId(group.availableUpdate)}
                    class="heading flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs font-semibold uppercase text-cyan-100/70"
                  >
                    <span
                      class="border border-cyan-100/20 bg-cyan-200/10 px-2 py-1 text-cyan-50"
                    >
                      Update {group.availableUpdate}
                    </span>
                    <span class="text-cyan-50/45">
                      {group.offers.length}
                      {group.offers.length === 1 ? 'ship' : 'ships'}
                    </span>
                    {#if selectedInGroup > 0}
                      <span class="text-cyan-200/90 group-open:hidden">
                        {selectedInGroup} selected
                      </span>
                    {/if}
                    {@render groupChevron()}
                  </h3>
                  <hr class="border-0 border-t border-cyan-100/20" />
                </summary>

                <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {#each group.offers as offer (offer.id)}
                    <ShipPurchaseToggle
                      {offer}
                      selected={plan.selectedShipIds.includes(offer.id)}
                      selectionOrder={plan.selectedShipIds.indexOf(offer.id) +
                        1}
                      scheduled={scheduleForShip(offer.id)}
                      onToggle={() => toggleShipPurchase(offer.id)}
                    />
                  {/each}
                </div>
              </details>
            {/each}
          </div>
        {/if}

        <details
          class="group mt-5"
          bind:open={otherSectionOpen}
          ontoggle={saveOtherSectionOpen}
        >
          <summary
            class="grid cursor-pointer list-none grid-cols-[minmax(1rem,1fr)_auto_minmax(1rem,1fr)] items-center gap-3 [&::-webkit-details-marker]:hidden"
          >
            <hr class="border-0 border-t border-cyan-100/20" />
            <h3
              class="heading flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs font-semibold uppercase text-cyan-100/70"
            >
              <span
                class="border border-cyan-100/20 bg-cyan-200/10 px-2 py-1 text-cyan-50"
              >
                Other
              </span>
              <span class="text-cyan-50/45"> 1 item </span>
              {#if plan.doubloonPacks > 0}
                <span class="text-cyan-200/90 group-open:hidden">
                  {plan.doubloonPacks} selected
                </span>
              {/if}
              {@render groupChevron()}
            </h3>
            <hr class="border-0 border-t border-cyan-100/20" />
          </summary>

          <div class="mt-3 overflow-hidden border border-white/15">
            <div
              class="heading hidden grid-cols-[minmax(13rem,1.2fr)_minmax(13rem,1fr)_minmax(9rem,0.8fr)] gap-4 border-b border-white/15 bg-white/[0.04] px-5 py-3 text-xs font-semibold uppercase text-cyan-100/65 sm:grid"
            >
              <span>Item</span>
              <span>Amount</span>
              <span>Tokens</span>
            </div>
            <PurchaseToggle
              id="doubloon-packs"
              icon={dubloonIcon}
              label="Doubloon pack"
              unit="pack"
              inputLabel="Doubloon packs"
              help={`One ${formatNumber(holidayConvoyEvent.doubloonPackDoubloons)}-doubloon pack per update; ${holidayConvoyEvent.doubloonPacks.length} total.`}
              tokenCost={holidayConvoyEvent.doubloonPackTokenCost}
              max={holidayConvoyEvent.doubloonPacks.length}
              schedule={doubloonPackSchedule}
              bind:value={plan.doubloonPacks}
            />
          </div>
        </details>

        <div
          class="mt-4 flex items-center justify-end border-t border-white/15 pt-4 text-sm text-cyan-50/70"
        >
          <span>
            Total:
            <strong class="text-white"
              >{formatNumber(activeGoalCost)} tokens</strong
            >
          </span>
        </div>
      </Box>

      <!-- Step 2: pace -->
      <Box variant="dark" padding="p-5 sm:p-7">
        <div class="flex items-start gap-3">
          {@render stepBadge(2)}
          <Title size="text-2xl sm:text-3xl">
            How much can you play?
            {#snippet subtitle()}
              Your daily battles and play days fill the goals above.
            {/snippet}
          </Title>
        </div>

        <div class="mt-6 space-y-5 border-t border-white/15 pt-6">
          <div>
            <div
              class="heading mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold uppercase text-cyan-100/80"
            >
              <span>Battles per day</span>
              {#if battleAverageImportEnabled}
                <span class="flex gap-2">
                  {#if wargamingSession === null}
                    <button
                      type="button"
                      class="heading border border-cyan-100/25 bg-cyan-200/15 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25 disabled:cursor-wait disabled:opacity-60"
                      onclick={toggleWargamingConnect}
                      disabled={isConnecting}
                    >
                      {isChoosingRealm ? 'Cancel' : 'Use my average'}
                    </button>
                  {:else}
                    <button
                      type="button"
                      class="heading border border-cyan-100/25 bg-cyan-200 px-3 py-1.5 text-xs font-semibold uppercase text-slate-950 transition hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-60"
                      onclick={fetchBattleAverage}
                      disabled={isFetchingBattleAverage}
                    >
                      {isFetchingBattleAverage
                        ? 'Fetching...'
                        : 'Use my average'}
                    </button>
                    <button
                      type="button"
                      class="heading border border-cyan-100/20 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
                      onclick={() =>
                        (showAccountSettings = !showAccountSettings)}
                    >
                      Account
                    </button>
                  {/if}
                </span>
              {/if}
            </div>

            {#if battleAverageImportEnabled && wargamingSession === null && isChoosingRealm}
              <div
                class="mb-3 border border-white/15 bg-slate-950/30 p-4"
                transition:slide={{ duration: 200 }}
              >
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
                <p class="mt-2 text-sm text-cyan-50/55">
                  Connect your Wargaming account to apply your recent battle
                  average.
                </p>
              </div>
            {/if}

            {#if battleAverageImportEnabled && wargamingSession !== null && showAccountSettings}
              <div
                class="mb-3 border border-white/15 bg-slate-950/30 p-4"
                transition:slide={{ duration: 200 }}
              >
                <p class="text-sm text-cyan-50/65">
                  Connected as {connectedAccountName}.
                </p>
                <label class="mt-3 block">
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
                <button
                  type="button"
                  class="heading mt-3 border border-cyan-100/20 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/70 transition hover:bg-white/10"
                  onclick={disconnectWargaming}
                >
                  Disconnect
                </button>
              </div>
            {/if}

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {#each battleStylePresets as style (style.id)}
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

            {#if battleAverageImportEnabled && battleAverage !== null}
              <p class="mt-2 text-sm text-cyan-50/65">
                You played {battleAverage.totalBattles} battles over the last
                {battleAverage.days} days. The {plan.dailyBattles === 5
                  ? '5+'
                  : plan.dailyBattles}
                daily battles option was applied automatically.
              </p>
            {/if}
            {#if battleAverageImportEnabled && wargamingError !== null}
              <p class="mt-2 text-sm font-semibold text-amber-200">
                {wargamingError}
              </p>
            {/if}
          </div>

          <div>
            <div
              class="heading mb-2 flex items-center justify-between text-sm font-semibold uppercase text-cyan-100/80"
            >
              <span>Days you can still play</span>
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
                Days per week you'll play during the remaining earning period.
              </span>
            {:else}
              <CurrencyInput
                id="total-days"
                label="Planned play days"
                bind:value={plan.totalDays}
                min={0}
                max={Math.max(plan.totalDays, availableDays)}
                help={`Up to ${formatNumber(availableDays)} earning days remain. Add tokens you already have under Current token balance.`}
              >
                {#snippet hint()}
                  {#if plan.totalDays > availableDays}
                    Your plan keeps {formatNumber(plan.totalDays)} play days; only
                    {formatNumber(projection.effectivePlayDays)} remaining days count
                    toward future earnings.
                  {:else}
                    {formatNumber(projection.effectivePlayDays)} play days count toward
                    future earnings.
                  {/if}
                {/snippet}
              </CurrencyInput>
            {/if}
          </div>
        </div>
      </Box>

      <!-- Step 3: resources -->
      <Box variant="subtle" padding="p-5 sm:p-6">
        <div class="flex items-start gap-3">
          {@render stepBadge(3)}
          <Title size="text-2xl sm:text-3xl">
            What can you convert?
            {#snippet subtitle()}
              Trade stockpiled resources for tokens. Entering what you own is
              optional and sharpens recommendations.
            {/snippet}
          </Title>
          <button
            type="button"
            class="heading ml-auto mt-0.5 shrink-0 border border-cyan-100/25 bg-cyan-200/15 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50 transition hover:bg-cyan-200/25 disabled:cursor-not-allowed disabled:opacity-40"
            onclick={convertAll}
            disabled={!canConvertAll}
          >
            Convert all
          </button>
        </div>

        <div class="mt-5 overflow-hidden border border-white/15">
          <ResourceToggle
            id="coal"
            icon={coalIcon}
            label="Coal"
            unit="coal"
            inputLabel="Coal to spend"
            conversion={holidayConvoyEvent.resourceConversions.coal}
            showOwned
            bind:value={plan.coal}
            bind:owned={plan.ownedCoal}
          />
          <div class="border-t border-white/10">
            <ResourceToggle
              id="steel"
              icon={steelIcon}
              label="Steel"
              unit="steel"
              inputLabel="Steel to spend"
              conversion={holidayConvoyEvent.resourceConversions.steel}
              showOwned
              bind:value={plan.steel}
              bind:owned={plan.ownedSteel}
            />
          </div>
          <div class="border-t border-white/10">
            <ResourceToggle
              id="research-points"
              label="Research points"
              unit="research points"
              icon={researchPointsIcon}
              inputLabel="Research points to spend"
              conversion={holidayConvoyEvent.resourceConversions.researchPoints}
              showOwned
              bind:value={plan.researchPoints}
              bind:owned={plan.ownedResearchPoints}
            />
          </div>
        </div>
      </Box>
    </section>

    <!-- Plans dock -->
    <aside
      bind:this={dockElement}
      class="hidden lg:visible lg:top-6 lg:block lg:self-start"
    >
      <!-- Watched by PlanStatusBar: the bar appears once the dock's goal
           tracker (its top edge) scrolls out of view. -->
      <div bind:this={dockTopSentinel} class="h-px" aria-hidden="true"></div>
      <PlanDock />

      <a
        href="https://buymeacoffee.com/rukenshia"
        target="_blank"
        rel="noopener noreferrer"
        class="w-full heading mt-4 inline-flex items-center gap-2 border border-amber-200/35 bg-amber-200/10 px-3 py-1.5 text-xs font-semibold uppercase text-amber-100/90 transition hover:border-amber-200/60 hover:bg-amber-200/20 hover:text-amber-50"
      >
        <span aria-hidden="true">☕</span>
        Enjoying this? Buy me a coffee
      </a>
    </aside>
  </div>

  <div class="lg:hidden">
    <div>
      <span class="block text-sm text-cyan-50/65">
        Press the bottom bar to manage your plan and see how you can achieve
        your goal.
      </span>
    </div>
  </div>

  <!-- Spacer so the mobile dock bar never covers content -->
  <div class="lg:hidden" aria-hidden="true"></div>
</div>

<!-- Desktop plan status bar -->
<PlanStatusBar
  dock={dockElement}
  watch={dockTopSentinel}
  {plan}
  goalCost={activeGoalCost}
  grossTokens={projection.grossTokens}
  gap={activeGoalGap}
  covered={activeGoalCovered}
/>

<!-- Mobile dock bar -->
<button
  type="button"
  onclick={() => (mobileDockOpen = true)}
  class="heading fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-cyan-200/30 bg-cyan-950/95 px-4 py-3 text-left backdrop-blur lg:hidden"
>
  <span class="min-w-0">
    <span
      class="flex items-center gap-2 text-xs font-semibold uppercase text-cyan-100/70"
    >
      <span
        class="h-2 w-2 shrink-0 rounded-full"
        style={`background-color: ${planColor(plan)};`}
      ></span>
      <span class="truncate">
        {plan.name} · press for details
      </span>
    </span>
    <span
      class={`block text-xl font-bold ${
        activeGoalCost > 0
          ? activeGoalCovered
            ? 'text-teal-100'
            : 'text-amber-100'
          : 'text-white'
      }`}
    >
      {#if activeGoalCost > 0}
        {#if activeGoalCovered}
          Goal covered
          {#if activeGoalSpare > 0}
            <span class="text-sm text-teal-100/70">
              · {formatNumber(activeGoalSpare)} spare
            </span>
          {/if}
        {:else}
          {formatNumber(activeGoalGap)} short
        {/if}
      {:else}
        {formatNumber(projection.projectedTokens)}
      {/if}
    </span>
  </span>
  <span
    class="shrink-0 border border-cyan-200/40 bg-cyan-200/15 px-3 py-2 text-xs font-semibold uppercase text-cyan-50"
  >
    Plans ({planStore.plans.length})
  </span>
</button>

<!-- Mobile dock sheet -->
{#if mobileDockOpen}
  <div class="fixed inset-0 z-30 lg:hidden">
    <button
      type="button"
      class="absolute inset-0 bg-slate-950/70"
      onclick={() => (mobileDockOpen = false)}
      aria-label="Close plans"
    ></button>
    <div
      class="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto border-t border-cyan-200/30 bg-slate-950/95"
      transition:slide={{ duration: 200 }}
    >
      <div class="flex items-center justify-between px-4 pt-3">
        <span class="heading text-sm font-semibold uppercase text-cyan-100/85">
          Your plans
        </span>
        <button
          type="button"
          class="heading border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase text-cyan-50/75 transition hover:bg-white/10"
          onclick={() => (mobileDockOpen = false)}
        >
          Close
        </button>
      </div>
      <div class="p-3">
        <PlanDock onPlanSelected={() => (mobileDockOpen = false)} />

        <a
          href="https://buymeacoffee.com/rukenshia"
          target="_blank"
          rel="noopener noreferrer"
          class="w-full heading mt-4 inline-flex items-center gap-2 border border-amber-200/35 bg-amber-200/10 px-3 py-1.5 text-xs font-semibold uppercase text-amber-100/90 transition hover:border-amber-200/60 hover:bg-amber-200/20 hover:text-amber-50"
        >
          <span aria-hidden="true">☕</span>
          Enjoying this? Buy me a coffee
        </a>
      </div>
    </div>
  </div>
{/if}

{#if sharedPlanPreview !== null}
  <ImportPlanModal
    name={sharedPlanPreview.name}
    inputs={sharedPlanPreview.inputs}
    startingTokens={tokenBalanceStore.currentTokens}
    canAdd={planStore.canAdd}
    onImport={importSharedPlan}
    onDismiss={dismissSharedPlan}
  />
{/if}

{#if shareUi.plan !== null}
  <ShareLinkModal plan={shareUi.plan} onClose={() => shareUi.close()} />
{/if}
