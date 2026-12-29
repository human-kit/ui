<script lang="ts">
	import * as Chart from '../index.parts.js';
	import CustomMark from './custom-mark-only-test.svelte';

	const values = [1, 3, 2, 5];
	const data = values.map((y, x) => ({ x, y }));
</script>

<Chart.Root id="custom" {data} x="x" y="y" locale="en-US" width={400} height={200}>
	<Chart.Title>Custom</Chart.Title>
	<Chart.Plot>
		<CustomMark {values} />
	</Chart.Plot>
</Chart.Root>
