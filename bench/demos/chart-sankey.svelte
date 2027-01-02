<script>
	import { Chart } from '@human-kit/ui/chart';
	import { links } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(links.map((l) => ({ ...l, v: l.v + tick })));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root aria-label="Sankey">
		<Chart.Plot>
			<Chart.Sankey {data} source="a" target="b" value="v" />
		</Chart.Plot>
	</Chart.Root>
</div>
