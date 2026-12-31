<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const services = [
		{ name: 'Requests', values: [31, 34, 30, 38, 41, 39, 46, 52, 49, 57], now: '57 k' },
		{ name: 'Errors', values: [9, 8, 11, 7, 6, 8, 5, 4, 5, 3], now: '3 k' },
		{ name: 'Latency', values: [120, 118, 131, 125, 122, 140, 138, 129, 127, 124], now: '124 ms' }
	].map((service) => ({
		...service,
		// The label says what the line shows: the chart has no data table.
		label: `${service.name}, last 10 days, from ${service.values[0]} to ${service.values.at(-1)}`,
		data: service.values.map((value, i) => ({ day: i + 1, value }))
	}));
</script>

<ul class="demo-chart demo-sparklines">
	{#each services as { name, label, data, now } (name)}
		<li>
			<span>{name}</span>
			<Chart.Root
				{data}
				x="day"
				y="value"
				xLabel="Day"
				yScale={{ zero: false, nice: false }}
				height={32}
				margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
				aria-label={label}
			>
				<Chart.Plot>
					<Chart.Line r={1.5} />
				</Chart.Plot>
				<Chart.Tooltip />
			</Chart.Root>
			<strong>{now}</strong>
		</li>
	{/each}
</ul>
