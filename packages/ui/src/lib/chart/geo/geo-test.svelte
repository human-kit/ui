<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { projectionAlbers } from '../projections/albers.js';
	import { projectionEqualEarth } from '../projections/equal-earth.js';
	import { projectionEquirectangular } from '../projections/equirectangular.js';
	import { projectionMercator } from '../projections/mercator.js';
	import type { ChartGeoFeature, ChartGeoProps, ChartRootProps } from '../types.js';

	const PROJECTIONS = {
		albers: projectionAlbers({ longitude: 20 }),
		equalEarth: projectionEqualEarth,
		mercator: projectionMercator,
		plain: projectionEquirectangular
	};

	let {
		features,
		projection = 'plain',
		width = 200,
		height = 100,
		geo = {},
		root = {}
	}: {
		features: ChartGeoProps<ChartGeoFeature>['features'];
		projection?: keyof typeof PROJECTIONS;
		width?: number;
		height?: number;
		geo?: Partial<ChartGeoProps<ChartGeoFeature>>;
		root?: Partial<ChartRootProps<object>>;
	} = $props();
</script>

<Chart.Root
	id="g"
	data={[]}
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="margin: 0; width: {width}px"
	aria-label="Map"
	{...root}
>
	<Chart.Plot>
		<Chart.Geo
			{features}
			projection={PROJECTIONS[projection]}
			value={(feature) => (feature.properties as { rate?: number } | null)?.rate}
			{...geo}
		/>
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
