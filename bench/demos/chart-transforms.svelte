<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { bin } from '@human-kit/ui/chart/transforms/bin';
	import { calendarDays } from '@human-kit/ui/chart/transforms/calendar';
	import { density } from '@human-kit/ui/chart/transforms/density';
	import { waterfall } from '@human-kit/ui/chart/transforms/waterfall';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(60, tick));
	const bins = $derived(bin(data, { value: 'y' }));
	const curve = $derived(density(data, { value: 'y' }));
	const steps = $derived(waterfall(points(6, tick), { value: 'y', label: 'x' }));
	const calendar = $derived(
		calendarDays(
			data.map((p) => ({ date: new Date(2026, 0, 1 + p.n), y: p.y })),
			{ date: 'date', value: 'y' }
		)
	);
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root data={bins} x="x0" y="count" aria-label="Transforms">
		<Chart.Plot>
			<Chart.Line />
		</Chart.Plot>
	</Chart.Root>
	<Chart.Root data={steps} x="label" y="end" xScale={{ type: scaleBand }} aria-label="Waterfall">
		<Chart.Plot>
			<Chart.Bar />
		</Chart.Plot>
	</Chart.Root>
</div>
<p>{curve.length} {calendar.length}</p>
