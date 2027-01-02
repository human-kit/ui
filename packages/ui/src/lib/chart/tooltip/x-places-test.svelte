<script lang="ts">
	import * as Chart from '../index.parts.js';
	import RowMark from './x-mark-test.svelte';

	let { onPlace }: { onPlace: () => void } = $props();

	const data = Array.from({ length: 1000 }, (_, x) => ({ x, y: x % 7 }));
	const points = data.map((datum, index) => ({
		datum,
		index,
		key: index,
		series: '',
		x: index,
		y: datum.y
	}));
</script>

<Chart.Root {data} x="x" y="y" width={400} height={200} locale="en-US" aria-label="Places">
	<Chart.Plot><RowMark {points} {onPlace} /></Chart.Plot>
	<Chart.Tooltip mode="x" />
</Chart.Root>
