<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartPoint } from '../types.js';

	type Row = { k: string | number; s: string; v: number | null };
	const LINES: Row[] = [
		// The series are at 10, 20 and 30. B has no value at 20, and C has only one.
		{ k: 10, s: 'A', v: 90 },
		{ k: 20, s: 'A', v: 80 },
		{ k: 30, s: 'A', v: 1000 },
		{ k: 10, s: 'B', v: 10 },
		{ k: 20, s: 'B', v: null },
		{ k: 30, s: 'B', v: 20 },
		{ k: 20, s: 'C', v: 50 }
	];
	const BARS: Row[] = ['one', 'two'].flatMap((k, i) =>
		['A', 'B'].map((s, j) => ({ k, s, v: 10 * (i + 1) + j }))
	);

	let {
		mark = 'Line',
		horizontal = false,
		custom = false,
		label,
		mode = 'x',
		data = mark === 'Bar' || mark === 'Arc' ? BARS : LINES,
		names = true,
		width = 400,
		style,
		onSelect
	}: {
		mark?: 'Line' | 'Area' | 'Bar' | 'Dot' | 'Arc';
		horizontal?: boolean;
		custom?: boolean;
		label?: string;
		mode?: 'point' | 'x';
		data?: Row[];
		names?: boolean;
		width?: number;
		style?: string;
		onSelect?: () => void;
	} = $props();

	let selected: ChartPoint<Row> | null = $state(null);
	let focused: ChartPoint<Row> | null = $state(null);
	const band = { type: scaleBand, padding: 0 };
</script>

<!-- The plot is at 0,0 of the figure and as large as it. The x values are at 0, 200 and 400. -->
<div style="position: absolute; left: 100px; top: 100px; font: 12px Arial">
	<Chart.Root
		{data}
		x={horizontal ? 'v' : 'k'}
		y={horizontal ? 'k' : 'v'}
		series={names ? 's' : undefined}
		xScale={!horizontal && mark === 'Bar' ? band : undefined}
		yScale={horizontal ? band : undefined}
		yLabel={label}
		locale="en-US"
		{width}
		height={200}
		margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
		bind:selected
		bind:focused
		{onSelect}
		aria-label="Test"
		style="margin: 0; width: {width}px; {style}"
	>
		<Chart.Plot>
			{#if mark === 'Line'}<Chart.Line />
			{:else if mark === 'Area'}<Chart.Area stacked />
			{:else if mark === 'Bar'}<Chart.Bar layout="stacked" />
			{:else if mark === 'Dot'}<Chart.Dot />
			{:else}<Chart.Arc />{/if}
		</Chart.Plot>
		{#if custom}
			<Chart.Tooltip {mode}>
				{#snippet children({ point, points })}
					{point.series}: {points.map((p) => `${p.point.series} ${p.text}`).join(', ')}
				{/snippet}
			</Chart.Tooltip>
		{:else}
			<Chart.Tooltip {mode} />
		{/if}
	</Chart.Root>
</div>
<output data-selected-series="">{selected?.series ?? 'none'}</output>
<output data-focused-series="">{focused?.series ?? 'none'}</output>
