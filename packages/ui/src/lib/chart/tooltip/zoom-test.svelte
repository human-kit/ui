<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartPoint } from '../types.js';

	type Row = { day: number; value: number };
	type Props = {
		/** The styles of a box around the chart. */
		box?: string;
		/** The styles of the SVG. */
		plot?: string;
		mode?: 'point' | 'x';
	};
	let { box, plot, mode }: Props = $props();
	let selected: ChartPoint<Row> | null = $state(null);

	const data: Row[] = Array.from({ length: 9 }, (_, day) => ({ day, value: 5 }));
</script>

<div style="width: 120px; padding-top: 80px; {box}">
	<Chart.Root
		{data}
		x="day"
		y="value"
		yScale={{ domain: [0, 10] }}
		width={120}
		height={60}
		margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
		bind:selected
		locale="en-US"
		aria-label="Values"
	>
		<Chart.Plot style={plot}><Chart.Line /></Chart.Plot>
		<Chart.Tooltip {mode} style="width: 20px; height: 10px; overflow: hidden" />
	</Chart.Root>
</div>
<output>{selected?.datum.day}</output>
