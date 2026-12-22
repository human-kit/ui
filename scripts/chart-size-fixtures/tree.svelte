<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { id: string; parent: string; v: number }[] } = $props();
</script>

<Chart.Root data={[]} x="x" y="y" aria-label="Tree">
	<Chart.Plot>
		<Chart.Tree {data} key="id" parent="parent" value="v" />
	</Chart.Plot>
</Chart.Root>
