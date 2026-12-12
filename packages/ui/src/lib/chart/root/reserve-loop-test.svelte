<script lang="ts">
	import * as Chart from '../index.parts.js';
	import ReserveLoopPart from './reserve-loop-part-test.svelte';

	let { width = 640 }: { width?: number } = $props();

	const data = [
		{ x: 0, y: 1 },
		{ x: 10, y: 2 }
	];
</script>

<Chart.Root {data} x="x" y="y" {width} height={200} margin={{ top: 8, bottom: 8, left: 30 }}>
	<Chart.Plot>
		<ReserveLoopPart wide={12} narrow={8} threshold={600} />
	</Chart.Plot>
</Chart.Root>
