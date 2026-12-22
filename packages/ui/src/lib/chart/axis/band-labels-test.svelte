<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	let {
		categories,
		value = 10,
		dir = 'ltr',
		horizontal = false,
		fontSize = 12,
		hidden = false,
		two = false
	}: {
		categories: string[];
		value?: number;
		dir?: 'ltr' | 'rtl';
		horizontal?: boolean;
		fontSize?: number;
		hidden?: boolean;
		/** A second horizontal axis, with a larger text, and a grid over the categories. */
		two?: boolean;
	} = $props();

	const data = $derived(categories.map((name, i) => ({ name, value: value + i })));
	const band = { type: scaleBand };
</script>

<div {dir} style="font: {fontSize}px Arial, sans-serif; display: {hidden ? 'none' : 'block'}">
	<Chart.Root
		{data}
		x={horizontal ? 'value' : 'name'}
		y={horizontal ? 'name' : 'value'}
		xScale={horizontal ? {} : band}
		yScale={horizontal ? band : {}}
		height={200}
	>
		<Chart.Plot>
			{#if two}
				<Chart.Grid axis="x" />
				<Chart.Axis position="top" class="large" />
			{/if}
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Bar />
		</Chart.Plot>
	</Chart.Root>
</div>

<style>
	:global(.large text) {
		font-size: 18px;
	}
</style>
