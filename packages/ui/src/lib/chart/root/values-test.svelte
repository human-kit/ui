<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ScaleOptions, ValueFormat } from '../types.js';

	type Row = { k?: unknown; v?: unknown; s?: string };
	type Props = {
		data: Row[];
		mark?:
			| 'Line'
			| 'Area'
			| 'Bar'
			| 'Dot'
			| 'Arc'
			| 'Beeswarm'
			| 'Funnel'
			| 'Lollipop'
			| 'PolarArea'
			| 'Radar'
			| 'RadialBar'
			| 'Stream'
			| 'Waffle';
		/** The mark has the rows, not the root. */
		own?: boolean;
		/** The rows of a second line, with the series name of the first mark. */
		second?: Row[];
		horizontal?: boolean;
		series?: boolean;
		xScale?: ScaleOptions;
		yScale?: ScaleOptions;
		xFormat?: ValueFormat;
		yFormat?: ValueFormat;
		locale?: string;
	};
	let {
		data,
		mark = 'Line',
		own = false,
		second,
		horizontal = false,
		series = false,
		xScale,
		yScale,
		xFormat,
		yFormat,
		locale = 'en-US'
	}: Props = $props();

	const channels = $derived({
		data,
		x: (row: Row) => (horizontal ? row.v : row.k) as number,
		y: (row: Row) => (horizontal ? row.k : row.v) as number,
		series: series ? (row: Row) => row.s! : undefined
	});
	// Each mark has its own props, and all of them take the channels.
	const Mark = $derived(Chart[mark] as typeof Chart.Line);
</script>

<Chart.Root
	{...own ? {} : channels}
	{xScale}
	{yScale}
	{xFormat}
	{yFormat}
	{locale}
	xLabel="X"
	yLabel="Y"
	width={480}
	height={240}
	aria-label="Test"
>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" label="" />
		<Chart.Axis position="left" label="" />
		{#if own}<Mark {...channels} />{:else}<Mark />{/if}
		{#if second}<Chart.Line data={second} />{/if}
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
