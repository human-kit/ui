<script>
	import { Chart } from '@human-kit/ui/chart';
	import { nodes } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(nodes.map((n) => ({ ...n, v: n.v && n.v + tick })));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root data={[]} x="x" y="y" aria-label="Icicle">
		<Chart.Plot>
			<Chart.Icicle {data} key="id" parent="parent" value="v" />
		</Chart.Plot>
	</Chart.Root>
</div>
