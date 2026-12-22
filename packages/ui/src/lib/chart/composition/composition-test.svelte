<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import { scalePoint } from '../scales/point.js';
	import { bin } from '../transforms/bin.js';
	import { density } from '../transforms/density.js';

	let {
		kind
	}: { kind: 'sparkline' | 'combo' | 'pyramid' | 'bullet' | 'histogram' | 'slope' | 'density' } =
		$props();

	const sales = [
		{ month: 'Jan', sales: 40, goal: 50 },
		{ month: 'Feb', sales: 60, goal: 30 }
	];
	const people = [
		{ age: '20+', sex: 'Women', n: -30 },
		{ age: '20+', sex: 'Men', n: 20 },
		{ age: '0–19', sex: 'Women', n: -10 },
		{ age: '0–19', sex: 'Men', n: 40 }
	];
	const teams = [
		{ team: 'North', result: 80, target: 60 },
		{ team: 'South', result: 40, target: 100 }
	];
	const minutes = [1, 4, 12, 15, 18, 27].map((v) => ({ v }));
	const bins = bin(minutes, { value: 'v', bins: [0, 10, 20, 30] });
	const ranks = [
		{ year: '2020', team: 'a', rank: 1 },
		{ year: '2021', team: 'a', rank: 2 },
		{ year: '2020', team: 'b', rank: 2 },
		{ year: '2021', team: 'b', rank: 1 }
	];
	const curve = density(
		[
			{ v: 2, g: 'a' },
			{ v: 6, g: 'b' }
		],
		{ value: 'v', by: 'g', bandwidth: 1, domain: [0, 8], count: 9 }
	);
	const frame = {
		locale: 'en-US',
		width: 200,
		height: 100,
		margin: { top: 0, right: 0, bottom: 0, left: 0 },
		'aria-label': 'Chart'
	};
</script>

{#snippet rest()}
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
{/snippet}

{#if kind === 'sparkline'}
	<Chart.Root
		{...frame}
		data={[3, 5, 4].map((v, day) => ({ day, v }))}
		x="day"
		y="v"
		yScale={{ zero: false, nice: false }}
	>
		<Chart.Plot><Chart.Line r={1} /></Chart.Plot>
	</Chart.Root>
{:else if kind === 'combo'}
	<Chart.Root
		{...frame}
		data={sales}
		x="month"
		y="sales"
		xScale={{ type: scaleBand, padding: 0 }}
		yScale={{ domain: [0, 100] }}
	>
		<Chart.Plot>
			<Chart.Bar name="Sales" />
			<Chart.Line data={sales} y="goal" name="Goal" r={2} />
		</Chart.Plot>
		{@render rest()}
	</Chart.Root>
{:else if kind === 'pyramid'}
	<Chart.Root
		{...frame}
		data={people}
		x="n"
		y="age"
		series="sex"
		yScale={{ type: scaleBand, padding: 0 }}
		xScale={{ domain: [-50, 50] }}
		xFormat={(value) => `${Math.abs(Number(value))}`}
	>
		<Chart.Plot><Chart.Bar layout="stacked" /></Chart.Plot>
		{@render rest()}
	</Chart.Root>
{:else if kind === 'bullet'}
	<Chart.Root
		{...frame}
		data={teams}
		x="result"
		y="team"
		yScale={{ type: scaleBand, padding: 0 }}
		xScale={{ domain: [0, 100] }}
	>
		<Chart.Plot>
			<Chart.Bar name="Result" />
			<Chart.Dot data={teams} x="target" name="Target" symbol="diamond" />
		</Chart.Plot>
		{@render rest()}
	</Chart.Root>
{:else if kind === 'histogram'}
	<Chart.Root
		{...frame}
		data={bins}
		x="label"
		y="count"
		xScale={{ type: scaleBand, padding: 0 }}
		yScale={{ domain: [0, 4] }}
	>
		<Chart.Plot><Chart.Bar /></Chart.Plot>
		{@render rest()}
	</Chart.Root>
{:else if kind === 'slope'}
	<Chart.Root
		{...frame}
		data={ranks}
		x="year"
		y="rank"
		series="team"
		xScale={{ type: scalePoint, padding: 0 }}
		yScale={{ domain: [2, 1], nice: false }}
	>
		<Chart.Plot><Chart.Line r={1} /></Chart.Plot>
		{@render rest()}
	</Chart.Root>
{:else}
	<Chart.Root {...frame} data={curve} x="value" y="density" series="group">
		<Chart.Plot><Chart.Area /></Chart.Plot>
		{@render rest()}
	</Chart.Root>
{/if}
