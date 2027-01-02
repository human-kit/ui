<script lang="ts">
	import { useChartContext } from '../index.js';
	import type { ChartSeries } from '../root/context.js';

	let { values }: { values: number[] } = $props();

	const ctx = useChartContext('CustomMark');
	const groups = $derived<ChartSeries[]>([
		{
			name: '',
			points: values.map((y, x) => ({ datum: { x, y }, index: x, key: x, series: '', x, y })),
			breaks: []
		}
	]);
	const place = (i: number) => [ctx.xScale(i), ctx.yScale(values[i])] as const;
	const registration = ctx.register({
		read: () => groups,
		anchor: (_, i) => [...place(i)]
	});
	$effect(() => registration.unregister);
</script>

{#each groups[0].points as point, i (point.key)}
	<circle
		cx={place(i)[0]}
		cy={place(i)[1]}
		r="3"
		data-point=""
		{...ctx.point(registration.id, 0, i, point)}
	/>
{/each}
