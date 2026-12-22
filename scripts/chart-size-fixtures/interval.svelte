<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';
	import { scaleBand } from '../../packages/ui/src/lib/chart/scales/band.js';

	let { data }: { data: { x: string; y: number; a: number; b: number }[] } = $props();
</script>

<Chart.Root {data} x="x" y="y" xScale={{ type: scaleBand }} aria-label="Interval">
	<Chart.Plot>
		<Chart.Bar />
		<Chart.Interval {data} low="a" high="b" label="CI" />
	</Chart.Plot>
</Chart.Root>
