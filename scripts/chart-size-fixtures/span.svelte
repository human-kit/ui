<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';
	import { scaleBand } from '../../packages/ui/src/lib/chart/scales/band.js';

	let { data }: { data: { x: string; a: number; b: number }[] } = $props();
</script>

<Chart.Root xScale={{ type: scaleBand }} aria-label="Span">
	<Chart.Plot>
		<Chart.Span {data} x="x" start="a" end="b" />
	</Chart.Plot>
</Chart.Root>
