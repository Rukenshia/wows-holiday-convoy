<script module lang="ts">
  export interface ChartSeries {
    id: string;
    name: string;
    color: string;
    points: { dateIso: string; cumulativeTokens: number }[];
    markers?: { dateIso: string; cumulativeTokens: number; label: string }[];
  }
</script>

<script lang="ts">
  let {
    series,
    compact = false
  }: {
    series: ChartSeries[];
    compact?: boolean;
  } = $props();

  let hiddenSeriesIds = $state<string[]>([]);
  let hiddenSeriesIdSet = $derived(new Set(hiddenSeriesIds));
  let plottedSeries = $derived(
    series.filter((s) => !hiddenSeriesIdSet.has(s.id))
  );
  let width = $derived(compact ? 320 : 640);
  let height = $derived(compact ? 88 : 300);
  let inset = $derived(
    compact
      ? { top: 6, right: 6, bottom: 6, left: 6 }
      : { top: 16, right: 16, bottom: 24, left: 56 }
  );
  let plotWidth = $derived(width - inset.left - inset.right);
  let plotHeight = $derived(height - inset.top - inset.bottom);

  let timeDomain = $derived.by(() => {
    const times = series.flatMap((s) => s.points.map((p) => toUtc(p.dateIso)));
    const min = Math.min(...times);
    const max = Math.max(...times);
    return { min, max: max > min ? max : min + 86_400_000 };
  });

  let maxTokens = $derived.by(() => {
    const values = series.flatMap((s) =>
      s.points.map((p) => p.cumulativeTokens)
    );
    return niceCeil(Math.max(1, ...values));
  });

  let yTicks = $derived(
    [0, 0.25, 0.5, 0.75, 1].map((fraction) => fraction * maxTokens)
  );

  const monthLabels = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec'
  ];

  let monthTicks = $derived.by(() => {
    const ticks: { time: number; label: string }[] = [];
    const start = new Date(timeDomain.min);
    let year = start.getUTCFullYear();
    let month = start.getUTCMonth() + 1;
    while (Date.UTC(year, month, 1) <= timeDomain.max) {
      ticks.push({
        time: Date.UTC(year, month, 1),
        label: monthLabels[((month % 12) + 12) % 12]
      });
      month += 1;
      if (month === 12) {
        month = 0;
        year += 1;
      }
    }
    return ticks;
  });

  function toUtc(dateIso: string): number {
    const [year, month, day] = dateIso.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  }

  function x(time: number): number {
    return (
      inset.left +
      ((time - timeDomain.min) / (timeDomain.max - timeDomain.min)) * plotWidth
    );
  }

  function y(tokens: number): number {
    return inset.top + plotHeight - (tokens / maxTokens) * plotHeight;
  }

  function polylinePoints(s: ChartSeries): string {
    return s.points
      .map(
        (p) =>
          `${x(toUtc(p.dateIso)).toFixed(1)},${y(p.cumulativeTokens).toFixed(1)}`
      )
      .join(' ');
  }

  function markerLabelAnchor(dateIso: string): 'start' | 'end' {
    return x(toUtc(dateIso)) > width - inset.right - 130 ? 'end' : 'start';
  }

  function markerLabelX(dateIso: string): number {
    const markerX = x(toUtc(dateIso));
    return markerLabelAnchor(dateIso) === 'end' ? markerX - 8 : markerX + 8;
  }

  function markerLabelY(tokens: number, index: number): number {
    const markerY = y(tokens);
    const offset = index % 2 === 0 ? -8 : 16;
    return Math.min(
      height - inset.bottom - 4,
      Math.max(inset.top + 11, markerY + offset)
    );
  }

  function isSeriesVisible(id: string): boolean {
    return !hiddenSeriesIdSet.has(id);
  }

  function toggleSeries(id: string): void {
    hiddenSeriesIds = isSeriesVisible(id)
      ? [...hiddenSeriesIds, id]
      : hiddenSeriesIds.filter((hiddenId) => hiddenId !== id);
  }

  $effect(() => {
    const validSeriesIds = new Set(series.map((s) => s.id));
    const validHiddenSeriesIds = hiddenSeriesIds.filter((id) =>
      validSeriesIds.has(id)
    );

    if (validHiddenSeriesIds.length !== hiddenSeriesIds.length) {
      hiddenSeriesIds = validHiddenSeriesIds;
    }
  });

  function niceCeil(value: number): number {
    const magnitude = 10 ** Math.floor(Math.log10(value));
    for (const factor of [1, 2, 2.5, 5, 10]) {
      if (value <= factor * magnitude) {
        return factor * magnitude;
      }
    }
    return 10 * magnitude;
  }

  function formatCompact(value: number): string {
    if (value >= 1000) {
      const thousands = value / 1000;
      return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
    }
    return `${value}`;
  }
</script>

<div>
  <svg
    viewBox={`0 0 ${width} ${height}`}
    class="h-auto w-full"
    role="img"
    aria-label="Projected tokens over the event for each plan"
  >
    {#if !compact}
      {#each yTicks as tick (tick)}
        <line
          x1={inset.left}
          x2={width - inset.right}
          y1={y(tick)}
          y2={y(tick)}
          stroke="rgba(255,255,255,0.08)"
        />
        <text
          x={inset.left - 8}
          y={y(tick) + 4}
          text-anchor="end"
          font-size="11"
          fill="rgb(207 250 254 / 0.55)"
        >
          {formatCompact(tick)}
        </text>
      {/each}

      {#each monthTicks as tick (tick.time)}
        <text
          x={x(tick.time)}
          y={height - 6}
          text-anchor="middle"
          font-size="11"
          fill="rgb(207 250 254 / 0.55)"
        >
          {tick.label}
        </text>
      {/each}
    {/if}

    {#each plottedSeries as s (s.id)}
      <polyline
        points={polylinePoints(s)}
        fill="none"
        stroke={s.color}
        stroke-width="2"
        stroke-linejoin="round"
      />
      {#if s.points.length > 0}
        <circle
          cx={x(toUtc(s.points[s.points.length - 1].dateIso))}
          cy={y(s.points[s.points.length - 1].cumulativeTokens)}
          r="3"
          fill={s.color}
        />
      {/if}
      {#each s.markers ?? [] as marker, markerIndex (`${s.id}-${marker.dateIso}-${marker.label}`)}
        <circle
          cx={x(toUtc(marker.dateIso))}
          cy={y(marker.cumulativeTokens)}
          r={compact ? 2.5 : 3.5}
          fill="#0f172a"
          stroke={s.color}
          stroke-width="2"
        >
          {#if !compact}
            <title>{marker.label}</title>
          {/if}
        </circle>
        {#if !compact}
          <text
            x={markerLabelX(marker.dateIso)}
            y={markerLabelY(marker.cumulativeTokens, markerIndex)}
            text-anchor={markerLabelAnchor(marker.dateIso)}
            font-size="10"
            font-weight="700"
            fill={s.color}
            stroke="#0f172a"
            stroke-width="3"
            stroke-linejoin="round"
            paint-order="stroke"
          >
            {marker.label}
          </text>
        {/if}
      {/each}
    {/each}
  </svg>

  {#if !compact}
    <div class="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      {#each series as s (s.id)}
        <button
          type="button"
          class={`flex items-center gap-2 text-sm transition ${
            isSeriesVisible(s.id)
              ? 'text-cyan-50/75 hover:text-cyan-50'
              : 'text-cyan-50/35 hover:text-cyan-50/60'
          }`}
          onclick={() => toggleSeries(s.id)}
          aria-pressed={isSeriesVisible(s.id)}
          aria-label={`${isSeriesVisible(s.id) ? 'Hide' : 'Show'} ${s.name}`}
        >
          <span
            class="inline-block h-2.5 w-2.5 rounded-full"
            style={`background-color: ${s.color}; opacity: ${
              isSeriesVisible(s.id) ? 1 : 0.35
            };`}
          ></span>
          <span class={isSeriesVisible(s.id) ? '' : 'line-through'}>
            {s.name}
          </span>
        </button>
      {/each}
    </div>
  {/if}
</div>
