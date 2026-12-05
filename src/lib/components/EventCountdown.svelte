<script lang="ts">
  import Box from './Box.svelte';
  import { holidayConvoyEvent } from '$lib/calculator/event';
  import { formatNumber } from '$lib/calculator/format';
  import { getDefaultAvailableDays } from '$lib/calculator/tokens';
  import { createPersistedDisclosure } from '$lib/persisted-disclosure.svelte';
  import { DAY_MS, isoDateToUtcMs, utcDayStart } from '$lib/dates';
  import { currentTime } from '$lib/current-time.svelte';

  const earningPeriod = holidayConvoyEvent.earningPeriod;
  const spendingPeriod = holidayConvoyEvent.spendingPeriod;
  const earningGuide = createPersistedDisclosure(
    'event-countdown:earning-guide',
    true
  );

  function daysBetween(from: number, to: number): number {
    return Math.max(0, Math.floor((to - from) / DAY_MS));
  }

  const start = isoDateToUtcMs(earningPeriod.startsOn);
  const end = isoDateToUtcMs(earningPeriod.endsOn);
  const spendingEnd = isoDateToUtcMs(spendingPeriod.endsOn);

  let today = $derived(utcDayStart(currentTime.now));

  type Status = 'upcoming' | 'active' | 'ended';
  let status = $derived<Status>(
    today < start ? 'upcoming' : today > end ? 'ended' : 'active'
  );

  let daysLeft = $derived(getDefaultAvailableDays(currentTime.now));
  let daysUntilStart = $derived(daysBetween(today, start));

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

  let headline = $derived(
    status === 'active'
      ? formatNumber(daysLeft)
      : status === 'upcoming'
        ? formatNumber(daysUntilStart)
        : '0'
  );

  let headlineLabel = $derived(
    status === 'active'
      ? 'days left to earn'
      : status === 'upcoming'
        ? 'days until the event starts'
        : 'the earning period has ended'
  );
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
      bind:open={earningGuide.open}
      ontoggle={earningGuide.onToggle}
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
