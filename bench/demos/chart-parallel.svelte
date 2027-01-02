<script>
	import { Chart } from '@human-kit/ui/chart';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(30, tick).map((p) => ({ ...p, x: p.n })));
</script>

<div style="width: 480px; height: 240px">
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
</div>
