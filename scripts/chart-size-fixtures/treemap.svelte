<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { id: string; parent: string; v: number }[] } = $props();
</script>

<Chart.Root aria-label="Treemap">
	<Chart.Plot>
		<Chart.Treemap {data} key="id" parent="parent" value="v" />
	</Chart.Plot>
</Chart.Root>
