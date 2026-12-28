<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	const data = ['North', 'South'].flatMap((region, r) =>
		['A long name of January', 'A long name of February', 'A long name of March'].map(
			(month, m) => ({ month, region, sales: (r + 1) * (m + 1) })
		)
	);

	let {
		highlight,
		skipOverlap = false,
		horizontal = false,
		element = $bindable()
	}: {
		highlight?: string[];
		skipOverlap?: boolean;
		horizontal?: boolean;
		element?: HTMLElement | null;
	} = $props();
</script>

<div style="background: rgb(1, 2, 3); color: rgb(200, 100, 50)">
	<Chart.Root
		bind:element
		{data}
		x={horizontal ? 'sales' : 'month'}
		y={horizontal ? 'month' : 'sales'}
		series="region"
		xScale={horizontal ? undefined : { type: scaleBand }}
		yScale={horizontal ? { type: scaleBand } : undefined}
		{highlight}
		width={300}
		height={200}
		aria-label="Sales"
	>
		<Chart.Title>Sales by month</Chart.Title>
		<Chart.Plot>
			<Chart.Axis position="bottom" {skipOverlap} />
			<Chart.Bar />
		</Chart.Plot>
		<Chart.Legend />
	</Chart.Root>
</div>
