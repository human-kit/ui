<script>
	import { Chart } from '@human-kit/ui/chart';
	import { extent, scaleColor } from '@human-kit/ui/chart/scales/color';
	import { scaleLinear } from '@human-kit/ui/chart/scales/linear';
	import { scaleLog } from '@human-kit/ui/chart/scales/log';
	import { scalePoint } from '@human-kit/ui/chart/scales/point';
	import { scalePower } from '@human-kit/ui/chart/scales/power';
	import { scaleWeek } from '@human-kit/ui/chart/scales/week';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(6, tick));
	// A week scale takes the first day of each week as a name.
	const weeks = $derived(data.map((p) => ({ x: `2026-0${p.n + 1}-05`, y: p.y })));
	const color = $derived(scaleColor(extent(data.map((p) => p.y))));
	const scales = [
		{ name: 'linear', type: scaleLinear },
		{ name: 'log', type: scaleLog },
		{ name: 'power', type: scalePower(2) }
	];
</script>

{#each scales as scale (scale.name)}
	<div style="width: 240px; height: 120px">
		<Chart.Root
			{data}
			x="x"
			y="y"
			xScale={{ type: scalePoint }}
			yScale={{ type: scale.type }}
			aria-label={scale.name}
		>
			<Chart.Plot>
				<Chart.Axis position="left" />
				<Chart.Line />
			</Chart.Plot>
		</Chart.Root>
	</div>
{/each}
<div style="width: 240px; height: 120px">
	<Chart.Root data={weeks} x="x" y="y" xScale={{ type: scaleWeek }} aria-label="week">
		<Chart.Plot>
			<Chart.Axis position="bottom" />
			<Chart.Dot />
		</Chart.Plot>
	</Chart.Root>
</div>
<span style="color: {color(data[0].y)}">color</span>
