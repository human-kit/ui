<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';

	let { data }: { data: { a: string; b: string; v: number }[] } = $props();
</script>

<Chart.Root aria-label="Sankey">
	<Chart.Plot>
		<Chart.Sankey {data} source="a" target="b" value="v" />
	</Chart.Plot>
</Chart.Root>
