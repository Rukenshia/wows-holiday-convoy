<script lang="ts">
  import { onMount } from 'svelte';
  import Box from './Box.svelte';
  import { holidayConvoyEvent } from '$lib/calculator/event';
  import { formatNumber } from '$lib/calculator/format';
  import { getDefaultAvailableDays } from '$lib/calculator/tokens';
  import {
    readDisclosureOpen,
    writeDisclosureOpen
  } from '$lib/persistent-ui-state';

  const earningPeriod = holidayConvoyEvent.earningPeriod;
  const spendingPeriod = holidayConvoyEvent.spendingPeriod;
  const earningGuideDisclosureKey = 'event-countdown:earning-guide';
  let earningGuideOpen = $state(true);
  let disclosureReady = $state(false);

  function parseIsoDate(value: string): number {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  }

  function todayUtc(): number {
    const now = new Date();
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  }

  function daysBetween(from: number, to: number): number {
    return Math.max(0, Math.floor((to - from) / 86_400_000));
  }

  const start = parseIsoDate(earningPeriod.startsOn);
  const end = parseIsoDate(earningPeriod.endsOn);
  const spendingEnd = parseIsoDate(spendingPeriod.endsOn);
  const today = todayUtc();

  type Status = 'upcoming' | 'active' | 'ended';
  const status: Status =
    today < start ? 'upcoming' : today > end ? 'ended' : 'active';

  const daysLeft = getDefaultAvailableDays();
  const daysUntilStart = daysBetween(today, start);

  const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });

  function formatEarningWindow(): string {
    return `${dateFormat.format(start)} – ${dateFormat.format(end)}`;
  }

  function formatSpendingDeadline(): string {
    return dateFormat.format(spendingEnd);
  }

  const headline =
    status === 'active'
      ? formatNumber(daysLeft)
      : status === 'upcoming'
        ? formatNumber(daysUntilStart)
        : '0';

  const headlineLabel =
    status === 'active'
      ? 'days left to earn'
      : status === 'upcoming'
        ? 'days until the event starts'
        : 'the earning period has ended';

  function saveEarningGuideOpen(event: Event): void {
    if (!disclosureReady) {
      return;
    }

    writeDisclosureOpen(
      earningGuideDisclosureKey,
      (event.currentTarget as HTMLDetailsElement).open
    );
  }

  onMount(() => {
    earningGuideOpen = readDisclosureOpen(
      earningGuideDisclosureKey,
      earningGuideOpen
    );
    disclosureReady = true;
  });
</script>

<Box variant="subtle" padding="p-5 sm:p-6">
  <div class="lg:grid lg:grid-cols-2 lg:items-center lg:gap-8">
    <div>
      <div class="heading text-sm font-semibold uppercase text-cyan-100/70">
        Holiday Convoy
      </div>
      <div class="mt-1 flex items-baseline gap-2">
        <span class="text-4xl font-bold text-white sm:text-5xl">{headline}</span
        >
        <span class="text-base text-cyan-50/75">{headlineLabel}</span>
      </div>
      <div class="mt-1 space-y-1 text-sm text-cyan-50/55">
        <div>Earn tokens: {formatEarningWindow()}</div>
        <div>Spend tokens until {formatSpendingDeadline()}</div>
      </div>
    </div>

    <details
      class="mt-5 border-t border-white/15 pt-4 lg:mt-0 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
      bind:open={earningGuideOpen}
      ontoggle={saveEarningGuideOpen}
    >
      <summary
        class="heading cursor-pointer text-sm font-semibold uppercase text-cyan-50/80"
      >
        How earning tokens works
      </summary>
      <ul class="mt-4 space-y-2.5 text-sm text-cyan-50/75">
        <li class="flex gap-2">
          <span class="text-cyan-200">1.</span>
          <span> Play battles for tokens </span>
        </li>
        <li class="flex gap-2">
          <span class="text-cyan-200">2.</span>
          <span>
            Convert spare coal, steel and research points straight into tokens.
          </span>
        </li>
        <li class="flex gap-2">
          <span class="text-cyan-200">3.</span>
          <span>
            Spend tokens on rewards. Leftover tokens convert to {formatNumber(
              holidayConvoyEvent.leftoverCreditRate
            )} credits each.
          </span>
        </li>
      </ul>
    </details>
  </div>
</Box>
