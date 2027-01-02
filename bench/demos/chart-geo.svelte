<script>
	import { Chart } from '@human-kit/ui/chart';
	import { projectionEqualEarth } from '@human-kit/ui/chart/projections/equal-earth';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(12, tick).map((p) => ({ ...p, x: p.n * 20 - 120 })));
	const features = $derived(
		data.map(({ x, y }) => ({
			properties: { y },
			geometry: {
				type: 'Polygon',
				coordinates: [
					[
						[x, 0],
						[x + 1, 0],
						[x, 1],
						[x, 0]
					]
				]
			}
		}))
	);
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root data={[]} x="x" y="y" aria-label="Geo">
		<Chart.Plot>
			<Chart.Geo
				{features}
				projection={projectionEqualEarth}
				value={(feature) => feature.properties.y}
			/>
		</Chart.Plot>
	</Chart.Root>
</div>
