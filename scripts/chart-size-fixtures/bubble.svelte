<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { x: number; y: number; v: number }[] } = $props();
</script>

<Chart.Root aria-label="Bubble">
	<Chart.Plot>
		<Chart.Bubble {data} x="x" y="y" size="v" />
	</Chart.Plot>
</Chart.Root>
