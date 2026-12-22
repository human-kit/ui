<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';
	import { projectionEqualEarth } from '../../packages/ui/src/lib/chart/projections/equal-earth.js';

	let { data }: { data: { x: number; y: number }[] } = $props();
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

<Chart.Root data={[]} x="x" y="y" aria-label="Geo">
	<Chart.Plot>
		<Chart.Geo
			{features}
			projection={projectionEqualEarth}
			value={(feature) => feature.properties.y}
		/>
	</Chart.Plot>
</Chart.Root>
