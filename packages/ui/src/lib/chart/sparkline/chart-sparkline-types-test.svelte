<!--
	A check of the types of `<Sparkline>`. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation. The second part has one wrong use in each
	block, and `check` fails when a block has no error.
-->
<script lang="ts">
	import { Chart } from '../index.js';
	import { scaleTime } from '../scales/time.js';
	import { Sparkline, sparklineDomain } from './index.js';

	const history = [{ day: new Date(), close: 3 as number | null, volume: 9, note: 'a' }];
	const trend = [1, 2, 3];
	const yScale = { zero: false, nice: false };
</script>

<Sparkline values={[1, 2, 3]} type="area" />
<Sparkline values={[1, null, undefined]} markers={['min', 'max']} baseline={2} band={[1, 2]} />
<Sparkline values={history} y="close" x="day" yFormat={{ style: 'currency', currency: 'EUR' }} />
<Sparkline values={history} y={(point) => point.volume - 1} x={(point) => point.note} />
<Sparkline values={trend} x={(value, index) => `${index}: ${value.toFixed()}`} />
<Sparkline
	values={history}
	y="volume"
	yScale={{ domain: sparklineDomain([history], 'volume'), zero: true }}
/>

<!-- The same `values`, `x`, `y` and `yScale` feed a chart. -->
<Sparkline values={history} x="day" y="close" {yScale} />
<Chart.Root
	data={history}
	x="day"
	y="close"
	xScale={{ type: scaleTime }}
	{yScale}
	aria-label="Price"
>
	<Chart.Plot><Chart.Line /></Chart.Plot>
</Chart.Root>
<Sparkline values={trend} {yScale} />
<Chart.Root data={trend} x={(_, i) => i} y={(value) => value} {yScale} aria-label="Trend">
	<Chart.Plot><Chart.Line /></Chart.Plot>
</Chart.Root>

<Sparkline
	values={[
		...history // @ts-expect-error: not a field of the points
	]}
	y="clos"
/>

<Sparkline
	values={[
		...history // @ts-expect-error: a field of text is not a value
	]}
	y="note"
/>

<Sparkline
	values={[
		1,
		2 // @ts-expect-error: numbers have no field
	]}
	y="close"
/>

<Sparkline
	values={[
		1,
		2 // @ts-expect-error: not a type of sparkline
	]}
	type="pie"
/>

<Sparkline
	values={[
		...history // @ts-expect-error: `x` is a field of the points
	]}
	y="close"
	x="date"
/>

<Sparkline
	values={[1, 2]}
	markers={[
		// @ts-expect-error: not a point that can be marked
		'middle'
	]}
/>
