<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { x: number; y: number }[] } = $props();
</script>

<Chart.Root data={[]} x="x" y="y" aria-label="Parallel">
	<Chart.Plot>
		<Chart.Parallel
			{data}
			dimensions={[
				{ value: 'x', label: 'x' },
				{ value: 'y', label: 'y' }
			]}
		/>
	</Chart.Plot>
</Chart.Root>
