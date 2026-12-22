<script lang="ts" module>
	export const MARKS = [
		'cell',
		'span',
		'interval',
		'candlestick',
		'box',
		'violin',
		'bubble',
		'radar',
		'radial-bar',
		'funnel',
		'treemap',
		'sunburst',
		'sankey',
		'chord',
		'lollipop',
		'hexbin',
		'contour',
		'polar-area',
		'stream',
		'waffle',
		'mosaic',
		'parallel',
		'geo',
		'icicle',
		'pack',
		'tree',
		'beeswarm'
	] as const;
	export type MarkName = (typeof MARKS)[number];
</script>

<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { projectionMercator } from '../projections/mercator.js';
	import { scaleBand } from '../scales/band.js';
	import { scaleLinear } from '../scales/linear.js';

	let {
		marks = MARKS,
		width,
		dir,
		reversed = false,
		hidden = [],
		own = false,
		labels = true
	}: {
		marks?: readonly MarkName[];
		/** The width of the container: the charts follow it. */
		width: number;
		dir?: 'rtl';
		reversed?: boolean;
		hidden?: string[];
		/** Only the marks have the rows, and an axis is before each mark. The ids are the same on a server. */
		own?: boolean;
		labels?: boolean;
	} = $props();

	const all = ['A', 'B', 'C', 'D'].flatMap((k, i) =>
		['one', 'two'].map((s, j) => {
			const v = 10 + i * 5 + j * 3;
			return { k, i, s, v, low: v - 4, high: v + 6, open: v - 2, size: 1 + i + j };
		})
	);
	const rows = $derived(all.filter((row) => !hidden.includes(row.s)));
	const single = $derived(rows.filter((row) => row.s === rows[0].s));
	const boxes = $derived(
		rows.map((row) => ({ ...row, q1: row.v - 2, median: row.v, q3: row.v + 2, outliers: [30] }))
	);
	const nodes = [
		{ id: 'a', up: '', v: 0 },
		{ id: 'a1', up: 'a', v: 3 },
		{ id: 'a2', up: 'a', v: 2 },
		{ id: 'b', up: '', v: 4 }
	];
	const regions = [0, 1, 2].map((i) => ({
		id: `r${i}`,
		properties: { v: i * 10 },
		geometry: {
			type: 'Polygon',
			coordinates: [
				[
					[i, 0],
					[i + 1, 0],
					[i, 1],
					[i, 0]
				]
			]
		}
	}));
	const links = [
		{ a: 'x', b: 'y', v: 3 },
		{ a: 'x', b: 'z', v: 2 }
	];

	const yScale = (mark: MarkName) =>
		mark === 'cell'
			? { type: scaleBand }
			: {
					type: scaleLinear,
					// The layers of a stream are around zero.
					domain: (mark === 'stream'
						? [reversed ? 60 : -60, reversed ? -60 : 60]
						: reversed
							? [40, 0]
							: [0, 40]) as [number, number]
				};
	const xScale = (mark: MarkName) =>
		mark === 'hexbin' || mark === 'contour'
			? { domain: [0, 40] as [number, number] }
			: mark === 'bubble'
				? { domain: (reversed ? [4, -1] : [-1, 4]) as [number, number] }
				: { type: scaleBand };
</script>

<div style="width: {width}px" dir={dir ?? 'ltr'}>
	{#each marks as mark (mark)}
		<Chart.Root
			id={own ? mark : undefined}
			data={own ? [] : rows}
			x={mark === 'bubble' ? 'i' : 'k'}
			y={mark === 'cell' ? 's' : 'v'}
			series={mark === 'cell' ? undefined : 's'}
			xScale={xScale(mark)}
			yScale={yScale(mark)}
			locale="en-US"
			height={200}
			margin={{ top: 10, right: 10, bottom: 10, left: 10 }}
			style="margin: 0"
			data-chart={mark}
			aria-label={mark}
		>
			<Chart.Plot>
				{#if own}
					<Chart.Axis position="bottom" />
					<Chart.Axis position="left" />
				{/if}
				{#if mark === 'cell'}
					<Chart.Cell data={rows} value="v" {labels} />
				{:else if mark === 'span'}
					<Chart.Span data={rows} start="low" end="high" />
				{:else if mark === 'interval'}
					{#if !own}<Chart.Line />{/if}
					<Chart.Interval data={rows} low="low" high="high" label="CI" />
				{:else if mark === 'candlestick'}
					<Chart.Candlestick data={single} open="open" high="high" low="low" />
				{:else if mark === 'box'}
					<Chart.Box data={boxes} />
				{:else if mark === 'violin'}
					<Chart.Violin data={all.map((row) => ({ ...row, k: row.s }))} />
				{:else if mark === 'bubble'}
					<Chart.Bubble data={rows} size="size" r={12} />
				{:else if mark === 'radar'}
					<Chart.Radar data={own ? rows : undefined} {labels} />
				{:else if mark === 'radial-bar'}
					<Chart.RadialBar data={single} {labels} />
				{:else if mark === 'funnel'}
					<Chart.Funnel data={single} {labels} />
				{:else if mark === 'treemap'}
					<Chart.Treemap data={nodes} key="id" parent="up" value="v" {labels} />
				{:else if mark === 'sunburst'}
					<Chart.Sunburst data={nodes} key="id" parent="up" value="v" {labels} />
				{:else if mark === 'chord'}
					<Chart.Chord data={links} source="a" target="b" value="v" {labels} />
				{:else if mark === 'lollipop'}
					<Chart.Lollipop data={own ? rows : undefined} />
				{:else if mark === 'hexbin'}
					<Chart.Hexbin data={rows} x="v" y="low" r={8} />
				{:else if mark === 'contour'}
					<Chart.Contour data={rows} x="v" y="low" />
				{:else if mark === 'polar-area'}
					<Chart.PolarArea data={rows} {labels} />
				{:else if mark === 'stream'}
					<Chart.Stream data={rows} />
				{:else if mark === 'waffle'}
					<Chart.Waffle data={single} />
				{:else if mark === 'mosaic'}
					<Chart.Mosaic data={rows} {labels} />
				{:else if mark === 'parallel'}
					<Chart.Parallel
						data={rows}
						dimensions={[
							{ value: 'v', label: 'Value' },
							{ value: 'low', label: 'Low' },
							{ value: 'high', label: 'High' }
						]}
					/>
				{:else if mark === 'geo'}
					<Chart.Geo
						features={regions}
						projection={projectionMercator}
						value={(region) => region.properties.v}
					/>
				{:else if mark === 'icicle'}
					<Chart.Icicle data={nodes} key="id" parent="up" value="v" {labels} />
				{:else if mark === 'pack'}
					<Chart.Pack data={nodes} key="id" parent="up" value="v" {labels} />
				{:else if mark === 'tree'}
					<Chart.Tree data={nodes} key="id" parent="up" value="v" {labels} />
				{:else if mark === 'beeswarm'}
					<Chart.Beeswarm data={rows} />
				{:else}
					<Chart.Sankey data={links} source="a" target="b" value="v" {labels} />
				{/if}
			</Chart.Plot>
			<Chart.Legend />
			<Chart.Tooltip />
			<Chart.DataTable />
		</Chart.Root>
	{/each}
</div>
