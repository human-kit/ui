<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	let {
		values,
		mark = 'line',
		low = 0,
		tooltip = 100,
		grow = 0,
		heights = [],
		follow = false,
		dir = 'ltr',
		box = '',
		title = true
	}: {
		values: number[];
		mark?: 'line' | 'area' | 'bar' | 'horizontal';
		/** The lowest value of the scale. */
		low?: number;
		/** The width of the tooltip, and how much wider it is at each point after the first. */
		tooltip?: number;
		grow?: number;
		/** The height of the tooltip at each point, or 44 pixels. */
		heights?: number[];
		follow?: boolean;
		dir?: 'ltr' | 'rtl';
		/** The CSS of the box around the chart. */
		box?: string;
		title?: boolean;
	} = $props();

	const data = $derived(values.map((value, i) => ({ key: `k${i}`, value })));
	const horizontal = $derived(mark === 'horizontal');
	const band = { type: scaleBand };
	const line = $derived({ nice: false, domain: [low, 100] as [number, number] });
</script>

<div data-box="" {dir} style={box}>
	<Chart.Root
		{data}
		x={horizontal ? 'value' : 'key'}
		y={horizontal ? 'key' : 'value'}
		xScale={horizontal ? line : band}
		yScale={horizontal ? band : line}
		height={220}
		margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
	>
		{#if title}<Chart.Title>Values</Chart.Title>{/if}
		<Chart.Plot>
			{#if mark === 'line'}<Chart.Line />{:else if mark === 'area'}<Chart.Area />{:else}<Chart.Bar
				/>{/if}
		</Chart.Plot>
		<Chart.Tooltip {follow}>
			{#snippet children(tip)}
				{@const index = Number(String(tip.point.key).match(/\d+/)?.[0] ?? 0)}
				<div style="height: {heights[index] ?? 44}px; width: {tooltip + grow * index}px">
					{tip.xText}
				</div>
			{/snippet}
		</Chart.Tooltip>
	</Chart.Root>
</div>
