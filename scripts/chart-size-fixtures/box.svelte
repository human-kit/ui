<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';
	import { scaleBand } from '../../packages/ui/src/lib/chart/scales/band.js';
	import { boxes } from '../../packages/ui/src/lib/chart/transforms/quartiles.js';

	let { data }: { data: { x: string; y: number }[] } = $props();
</script>

<Chart.Root xScale={{ type: scaleBand }} aria-label="Boxes">
	<Chart.Plot>
		<Chart.Box data={boxes(data, { by: 'x', value: 'y' })} x="group" />
	</Chart.Plot>
</Chart.Root>
