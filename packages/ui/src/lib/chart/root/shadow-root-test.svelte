<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	let { mark = 'bar' }: { mark?: 'bar' | 'sankey' | 'chord' | 'treemap' } = $props();

	const data = [
		{ name: 'a', value: 3 },
		{ name: 'b', value: 5 },
		{ name: 'c', value: 2 }
	];
	const links = [
		{ from: 'a', to: 'b', amount: 4 },
		{ from: 'a', to: 'c', amount: 1 }
	];
	const nodes = [
		{ id: 'top', parent: null, size: null },
		{ id: 'large', parent: 'top', size: 9 },
		{ id: 'small', parent: 'top', size: 4 }
	];
</script>

<button>Outside</button>
<Chart.Root
	{data}
	x="name"
	y="value"
	xScale={{ type: scaleBand }}
	width={300}
	height={200}
	locale="en-US"
	aria-label="Values"
>
	<Chart.Plot>
		{#if mark === 'bar'}<Chart.Bar />
		{:else if mark === 'sankey'}
			<Chart.Sankey data={links} source="from" target="to" value="amount" />
		{:else if mark === 'chord'}
			<Chart.Chord data={links} source="from" target="to" value="amount" />
		{:else}<Chart.Treemap data={nodes} key="id" parent="parent" value="size" />{/if}
	</Chart.Plot>
	<Chart.Tooltip />
</Chart.Root>
