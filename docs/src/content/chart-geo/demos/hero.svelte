<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { projectionAlbers } from '@human-kit/ui/chart/projections/albers';

	// The map of an island. In your application, load a GeoJSON file.
	const coast = {
		a: [-24, 65.5],
		b: [-21.5, 66.4],
		c: [-18, 66.1],
		d: [-15, 66.5],
		e: [-13.6, 65.2],
		f: [-14.5, 64.3],
		g: [-17, 63.7],
		h: [-19.5, 63.4],
		i: [-22.5, 63.9],
		j: [-22, 64.6]
	};
	const inland = { p: [-21, 65.3], q: [-18.2, 65], r: [-16.2, 65.3], s: [-19.3, 64.3] };
	const corners: Record<string, number[]> = { ...coast, ...inland };
	const provinces = [
		{ name: 'West', corners: 'abpj', people: 12 },
		{ name: 'North', corners: 'bcqp', people: 31 },
		{ name: 'Cape', corners: 'cdrq', people: 18 },
		{ name: 'East', corners: 'defr', people: 9 },
		{ name: 'Glacier', corners: 'rfgsq' },
		{ name: 'South', corners: 'sgh', people: 44 },
		{ name: 'Harbor', corners: 'shij', people: 97 },
		{ name: 'Center', corners: 'pqsj', people: 58 }
	];
	/** The border between two corners, with small turns. Two provinces have the same border. */
	const border = (a: number[], b: number[], turns = 4): number[][] => {
		if (!turns) return [a];
		const [from, to] = a[0] < b[0] ? [a, b] : [b, a];
		const wave = Math.sin(from[0] * 12.9 + to[1] * 78.2) * 43758.5;
		const turn = (wave - Math.floor(wave) - 0.5) * 0.4;
		const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
		const middle = [(a[0] + b[0]) / 2 - dy * turn * 2, (a[1] + b[1]) / 2 + (dx * turn) / 2];
		return [...border(a, middle, turns - 1), ...border(middle, b, turns - 1)];
	};
	const features = provinces.map(({ name, corners: ids, people }) => {
		const ring = [...ids].flatMap((id, i) => border(corners[id], corners[ids[i + 1] ?? ids[0]]));
		return {
			type: 'Feature',
			id: name,
			properties: { name, people },
			geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }
		};
	});
</script>

<Chart.Root data={[]} height={320} class="demo-chart">
	<Chart.Title>People per km² in the provinces of an island</Chart.Title>
	<Chart.Plot>
		<Chart.Geo
			{features}
			projection={projectionAlbers({ longitude: -19, parallels: [64, 66] })}
			value={(province) => province.properties.people}
			valueLabel="People per km²"
			domain={[0, 100]}
		/>
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
