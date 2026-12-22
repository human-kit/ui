<!-- One mark with its props, for the tests of a mark. The props are plain, thus the server gets them. -->
<script lang="ts">
	import type { Component } from 'svelte';
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import { scaleLinear } from '../scales/linear.js';
	import { scaleTime } from '../scales/time.js';

	const SCALES = { band: scaleBand, linear: scaleLinear, time: scaleTime };

	let {
		mark,
		markProps = {},
		root = {},
		scales = {},
		width = 200,
		height = 100,
		dir,
		legend = true
	}: {
		mark: keyof typeof Chart;
		markProps?: Record<string, unknown>;
		root?: Record<string, unknown>;
		/** The type of the two scales. */
		scales?: { x?: keyof typeof SCALES; y?: keyof typeof SCALES };
		width?: number;
		height?: number;
		dir?: 'rtl';
		legend?: boolean;
	} = $props();

	// The props of all of the marks have no common type.
	const Mark = $derived(Chart[mark] as unknown as Component<Record<string, unknown>>);
	const type = (name: keyof typeof SCALES = 'linear') =>
		name === 'band' ? { type: SCALES[name], padding: 0 } : { type: SCALES[name] };
</script>

<div style="width: {width}px" {dir}>
	<Chart.Root
		id="m"
		xScale={type(scales.x)}
		yScale={type(scales.y)}
		locale="en-US"
		{width}
		{height}
		margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
		style="margin: 0"
		aria-label="Chart"
		{...root}
	>
		<Chart.Plot>
			<Mark {...markProps} />
		</Chart.Plot>
		{#if legend}<Chart.Legend />{/if}
		<Chart.Tooltip />
		<Chart.DataTable />
	</Chart.Root>
</div>
