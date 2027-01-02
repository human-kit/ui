<script>
	import { Chart } from '@human-kit/ui/chart';
	import { projectionAlbers } from '@human-kit/ui/chart/projections/albers';
	import { projectionEquirectangular } from '@human-kit/ui/chart/projections/equirectangular';
	import { projectionMercator } from '@human-kit/ui/chart/projections/mercator';

	let { tick = 0 } = $props();
	const features = $derived([
		{
			properties: { y: tick },
			geometry: {
				type: 'Polygon',
				coordinates: [
					[
						[-100, 30],
						[-80, 30],
						[-90, 45],
						[-100, 30]
					]
				]
			}
		}
	]);
	const projections = [projectionAlbers(), projectionEquirectangular, projectionMercator];
</script>

{#each projections as projection, index (index)}
	<div style="width: 240px; height: 160px">
		<Chart.Root data={[]} x="x" y="y" aria-label="Map {index}">
			<Chart.Plot>
				<Chart.Geo {features} {projection} value={(feature) => feature.properties.y} />
			</Chart.Plot>
		</Chart.Root>
	</div>
{/each}
