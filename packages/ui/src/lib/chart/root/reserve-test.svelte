<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartValue } from '../types.js';
	import type { ChartContext } from './context.js';

	type ChartFormat = (value: ChartValue) => string;

	let {
		width,
		tickText = (value) => `${value}`,
		xText,
		vertical = true,
		onstart
	}: {
		width?: number;
		tickText?: ChartFormat;
		xText?: ChartFormat;
		/** Whether the chart has a left and a right axis. */
		vertical?: boolean;
		onstart?: (context: ChartContext) => void;
	} = $props();

	let context: ChartContext | undefined = $state.raw();
	$effect(() => onstart?.(context!));

	const data = [
		{ x: 0, y: 1 },
		{ x: 10, y: 2 }
	];
</script>

<Chart.Root {data} x="x" y="y" {width} height={200} xFormat={xText} yFormat={tickText} bind:context>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		{#if vertical}
			<Chart.Axis position="left" />
			<Chart.Axis position="right" />
		{/if}
		<Chart.Line />
	</Chart.Plot>
</Chart.Root>
