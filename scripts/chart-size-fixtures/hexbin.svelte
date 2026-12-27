<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { x: number; y: number }[] } = $props();
</script>

<Chart.Root data={[]} x="x" y="y" aria-label="Hexbin">
	<Chart.Plot>
		<Chart.Hexbin {data} x="x" y="y" />
	</Chart.Plot>
</Chart.Root>
