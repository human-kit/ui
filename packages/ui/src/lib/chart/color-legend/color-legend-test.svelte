<!-- A color legend and the mark that gives it its steps, as a page of an application has them: the
data is on the mark, the axes come before it, and the chart takes the width of its container. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { projectionEquirectangular } from '../projections/equirectangular.js';
	import { scaleBand } from '../scales/band.js';

	let { mark, domain }: { mark: 'Cell' | 'Contour' | 'Geo' | 'Hexbin'; domain?: [number, number] } =
		$props();

	const data = Array.from({ length: 300 }, (_, i) => ({
		x: (i * 37) % 101,
		y: (i * 53) % 97,
		day: `D${i % 5}`,
		hour: `H${i % 7}`,
		value: i % 41
	}));
	const square = (left: number, rate: number) => ({
		type: 'Feature' as const,
		id: left,
		properties: { rate },
		geometry: {
			type: 'Polygon' as const,
			coordinates: [
				[
					[left, 0],
					[left + 1, 0],
					[left + 1, 1],
					[left, 1],
					[left, 0]
				]
			]
		}
	});
	const features = [square(0, 10), square(1, 60)];
	const band = $derived(mark === 'Cell' ? { type: scaleBand } : undefined);
</script>

<div style="width: 300px">
	<!-- A `figure` has a margin of its own. -->
	<Chart.Root id="m" data={[]} xScale={band} yScale={band} locale="en-US" style="margin: 0">
		<Chart.Plot>
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			{#if mark === 'Cell'}
				<!-- One row for each cell: 5 days of 7 hours. -->
				<Chart.Cell data={data.slice(0, 35)} x="hour" y="day" value="value" {domain} />
			{:else if mark === 'Contour'}
				<Chart.Contour {data} x="x" y="y" />
			{:else if mark === 'Geo'}
				<Chart.Geo
					{features}
					projection={projectionEquirectangular}
					value={(feature) => feature.properties.rate}
					{domain}
				/>
			{:else}
				<Chart.Hexbin {data} x="x" y="y" {domain} />
			{/if}
		</Chart.Plot>
		<Chart.ColorLegend />
	</Chart.Root>
</div>
