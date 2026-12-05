<script lang="ts">
  import {
    doubloonPackAvailability,
    doubloonPackWindows,
    type DoubloonPackAvailability,
    type DoubloonPackChoice,
    type DoubloonPackChoices,
    type DoubloonPackWindow
  } from '$lib/calculator/doubloon-packs';
  import { holidayConvoyEvent } from '$lib/calculator/event';
  import { formatNumber, formatShortDate } from '$lib/calculator/format';
  import type { ScheduledPurchase } from '$lib/calculator/tokens';
  import { currentTime } from '$lib/current-time.svelte';

  type RowOption = 'skip' | DoubloonPackChoice;

  interface Row {
    pack: DoubloonPackWindow;
    availability: DoubloonPackAvailability;
    options: RowOption[];
    selected: RowOption;
    scheduled: ScheduledPurchase | null;
  }

  let {
    icon,
    choices,
    schedule = [],
    onChoose
  }: {
    icon?: string;
    choices: DoubloonPackChoices;
    schedule?: ScheduledPurchase[];
    onChoose: (update: string, choice: DoubloonPackChoice | null) => void;
  } = $props();

  let now = $derived(currentTime.now);

  let rows = $derived<Row[]>(
    doubloonPackWindows.map((pack) => {
      const availability = doubloonPackAvailability(pack, now);
      const choice = choices[pack.update] ?? null;
      const options: RowOption[] =
        availability === 'expired'
          ? ['skip', 'bought']
          : availability === 'upcoming'
            ? ['skip', 'planned']
            : ['skip', 'planned', 'bought'];
      const selected: RowOption =
        choice === 'bought'
          ? 'bought'
          : choice === 'planned' && availability !== 'expired'
            ? 'planned'
            : 'skip';

      return {
        pack,
        availability,
        options,
        selected,
        scheduled:
          schedule.find((purchase) => purchase.key === `pack-${pack.index}`) ??
          null
      };
    })
  );

  let plannedCount = $derived(
    rows.filter((row) => row.selected === 'planned').length
  );
  let boughtCount = $derived(
    rows.filter((row) => row.selected === 'bought').length
  );

  function optionLabel(option: RowOption, missed: boolean): string {
    if (option === 'skip') {
      return missed ? 'Missed' : 'Skip';
    }

    return option === 'planned' ? 'Plan' : 'Bought';
  }

  function windowLabel(pack: DoubloonPackWindow): string {
    const range = `${formatShortDate(pack.opensOn)} – ${formatShortDate(pack.closesOn)}`;
    return pack.dateIsApproximate ? `~${range}` : range;
  }

  function choose(update: string, option: RowOption): void {
    onChoose(update, option === 'skip' ? null : option);
  }

  /** Roving focus: arrow keys move between the radios and select as they go. */
  function handleGroupKeydown(event: KeyboardEvent, row: Row): void {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) {
      return;
    }

    event.preventDefault();
    const group = event.currentTarget as HTMLElement;
    const nextIndex =
      (row.options.indexOf(row.selected) + step + row.options.length) %
      row.options.length;
    choose(row.pack.update, row.options[nextIndex]);
    group.querySelectorAll<HTMLElement>('[role="radio"]')[nextIndex]?.focus();
  }
</script>

<div class="bg-slate-950/20 px-4 py-4 sm:px-5">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="min-w-0">
      <span
        class="heading flex items-center gap-2 font-semibold uppercase text-cyan-50"
      >
        {#if icon}
          <img src={icon} alt="" class="h-5 w-5 object-contain" />
        {/if}
        Doubloon packs
      </span>
      <span class="mt-1 block text-sm font-semibold text-cyan-50">
        {formatNumber(holidayConvoyEvent.doubloonPackTokenCost)} tokens per pack
      </span>
      <span
        class="mt-1 block text-sm text-cyan-50/60 sm:text-xs sm:text-cyan-50/55"
      >
        One {formatNumber(holidayConvoyEvent.doubloonPackDoubloons)}-doubloon
        pack per update, only while that update is live. Mark packs you already
        bought so they aren't counted again.
      </span>
    </div>
    <div class="text-right">
      <span class="text-lg font-bold text-cyan-100">
        {formatNumber(plannedCount * holidayConvoyEvent.doubloonPackTokenCost)}
      </span>
      <span class="block text-xs text-cyan-50/55">
        tokens to buy · {plannedCount} planned{#if boughtCount > 0}&nbsp;· {boughtCount}
          bought{/if}
      </span>
    </div>
  </div>

  <ul class="mt-4 divide-y divide-white/10 border-y border-white/10">
    {#each rows as row (row.pack.update)}
      {@const missed =
        row.availability === 'expired' && row.selected !== 'bought'}
      <li
        class={`grid grid-cols-1 items-center gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4 ${missed ? 'opacity-55' : ''}`}
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-baseline gap-x-2">
            <span class="heading text-sm font-semibold uppercase text-white">
              Update {row.pack.update}
            </span>
            <span class="text-xs text-cyan-50/50">{windowLabel(row.pack)}</span>
            {#if row.availability === 'available'}
              <span
                class="heading border border-cyan-200/40 px-1.5 text-[0.65rem] font-semibold uppercase text-cyan-200"
              >
                Live
              </span>
            {/if}
          </div>
          <div class="mt-0.5 text-xs font-semibold">
            {#if row.selected === 'bought'}
              <span class="text-cyan-50/55">
                Already paid; not counted toward your goal
              </span>
            {:else if missed}
              <span class="text-cyan-50/55">
                Update ended; not counted toward your goal
              </span>
            {:else if row.selected === 'planned' && row.scheduled !== null}
              {#if row.scheduled.affordable && row.scheduled.dateIso !== null}
                <span class="text-cyan-200">
                  Affordable {row.scheduled.dateIsApproximate ? 'around' : 'by'}
                  {formatShortDate(row.scheduled.dateIso)}
                </span>
              {:else}
                <span class="text-amber-200">
                  Not affordable before the update ends
                </span>
              {/if}
            {/if}
          </div>
        </div>

        <div
          class="flex w-fit overflow-hidden border border-white/15"
          role="radiogroup"
          tabindex="-1"
          aria-label={`Doubloon pack for update ${row.pack.update}`}
          onkeydown={(event) => handleGroupKeydown(event, row)}
        >
          {#each row.options as option (option)}
            {@const active = row.selected === option}
            <button
              type="button"
              role="radio"
              aria-checked={active}
              tabindex={active ? 0 : -1}
              class={`heading min-w-[4.5rem] px-3 py-1.5 text-xs font-semibold uppercase transition ${
                active
                  ? option === 'planned'
                    ? 'bg-cyan-200 text-slate-950'
                    : option === 'bought'
                      ? 'bg-teal-300/80 text-slate-950'
                      : 'bg-white/15 text-cyan-50'
                  : 'bg-slate-950/30 text-cyan-50/60 hover:bg-white/10 hover:text-cyan-50'
              }`}
              onclick={() => choose(row.pack.update, option)}
            >
              {optionLabel(option, missed)}
            </button>
          {/each}
        </div>
      </li>
    {/each}
  </ul>
</div>
