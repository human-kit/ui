<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	// Parts that change what a part before them wrote.
	let {
		part,
		known = false,
		onRender
	}: {
		part: 'stack' | 'rule' | 'label' | 'grid' | 'legend' | 'compare' | 'interval';
		/** The chart does not need the second render: the root has what the part gives. */
		known?: boolean;
		onRender?: () => void;
	} = $props();

	const data = [
		{ month: 'Jan', kind: 'a', sales: 40 },
		{ month: 'Jan', kind: 'b', sales: 60 },
		{ month: 'Feb', kind: 'a', sales: 20 }
	];
	const top = $derived(part === 'stack' ? 100 : part === 'rule' ? 140 : 60);
</script>

<Chart.Root
	id="o"
	{data}
	x="month"
	y="sales"
	series="kind"
	xScale={{ type: scaleBand }}
	yScale={known ? { domain: [0, top], nice: true } : undefined}
	yLabel={known && part === 'label' ? 'Sales' : undefined}
	margin={known && part === 'grid' ? { top: 8, right: 8, bottom: 8, left: 8 } : undefined}
	width={400}
	height={200}
	aria-label="Sales"
>
	{#if part === 'legend' && !known}<Chart.Legend />{/if}
	{onRender?.()}
	<Chart.Plot>
		<Chart.Grid />
		{#if part !== 'grid'}
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" label={!known && part === 'label' ? 'Sales' : undefined} />
		{/if}
		<Chart.Bar layout={part === 'stack' ? 'stacked' : 'grouped'} />
		{#if part === 'rule'}<Chart.Rule value={140} label="Target" />{/if}
		{#if part === 'compare'}
			<Chart.Rule value={30} label="Target" compare={(point) => `${point.y} of 30`} />
		{/if}
		{#if part === 'interval'}
			<Chart.Interval
				data={[{ month: 'Feb', kind: 'a', low: 10, high: 30 }]}
				low="low"
				high="high"
				label="Range"
			/>
		{/if}
	</Chart.Plot>
	{#if part === 'legend' && known}<Chart.Legend />{/if}
</Chart.Root>
