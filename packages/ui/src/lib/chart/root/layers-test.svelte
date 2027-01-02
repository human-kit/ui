<!-- The marks of the chart come from a list, as in a chart whose user selects the layers. -->
<script lang="ts">
	import type { Component } from 'svelte';
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	type Props = {
		layers: { mark: keyof typeof Chart; props: Record<string, unknown> }[];
		root?: Record<string, unknown>;
	};
	let { layers, root = {} }: Props = $props();

	// The props of all of the marks have no common type.
	const components = Chart as unknown as Record<string, Component<Record<string, unknown>>>;
</script>

<Chart.Root
	xScale={{ type: scaleBand }}
	width={300}
	height={200}
	locale="en-US"
	aria-label="Layers"
	{...root}
>
	<Chart.Plot>
		{#each layers as { mark, props }, i (i)}
			{@const Mark = components[mark]}
			<Mark {...props} />
		{/each}
	</Chart.Plot>
	<Chart.Tooltip />
</Chart.Root>
