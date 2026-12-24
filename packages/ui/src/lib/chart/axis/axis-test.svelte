<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleTime } from '../scales/time.js';
	import type { ValueFormat } from '../types.js';

	type Row = { date: Date; value: number };

	let {
		yFormat,
		label = 'Value (USD)',
		dates = [2015, 2016, 2017, 2018, 2019, 2020].map((year) => new Date(year, 0, 1)),
		position = 'bottom',
		width = 480
	}: {
		yFormat?: ValueFormat;
		label?: string;
		dates?: Date[];
		/** The side of the time axis. On the left or the right, the dates are on the y axis. */
		position?: 'bottom' | 'top' | 'left' | 'right';
		width?: number;
	} = $props();

	const vertical = $derived(position === 'left' || position === 'right');
	const data: Row[] = $derived(dates.map((date, i) => ({ date, value: 1000 + i * 2500 })));
</script>

<Chart.Root
	{data}
	x={vertical ? 'value' : 'date'}
	y={vertical ? 'date' : 'value'}
	xScale={vertical ? undefined : { type: scaleTime }}
	yScale={vertical ? { type: scaleTime, zero: false } : undefined}
	{yFormat}
	locale="en-US"
	{width}
	height={240}
	aria-label="Test"
>
	<Chart.Plot>
		<Chart.Grid axis="y" />
		<Chart.Axis {position} />
		<Chart.Axis position={vertical ? 'bottom' : 'left'} {label} />
		<Chart.Line />
	</Chart.Plot>
</Chart.Root>
