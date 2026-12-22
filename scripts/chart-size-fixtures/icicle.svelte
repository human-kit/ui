<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { id: string; parent: string; v: number }[] } = $props();
</script>

<Chart.Root data={[]} x="x" y="y" aria-label="Icicle">
	<Chart.Plot>
		<Chart.Icicle {data} key="id" parent="parent" value="v" />
	</Chart.Plot>
</Chart.Root>
