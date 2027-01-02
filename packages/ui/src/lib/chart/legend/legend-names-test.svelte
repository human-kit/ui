<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	const parts = [
		{ name: 'North', value: 2 },
		{ name: 'South', value: 1 }
	];
</script>

<Chart.Root data={parts} x="name" y="value" xScale={{ type: scaleBand }} width={200} height={200}>
	<Chart.Plot>
		<Chart.Arc />
		<Chart.Line name="North" />
	</Chart.Plot>
	<Chart.Legend />
</Chart.Root>
