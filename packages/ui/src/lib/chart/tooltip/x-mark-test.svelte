<script lang="ts">
	import { useChartContext } from '../index.js';
	import type { ChartPoint } from '../types.js';

	type Props = {
		points: ChartPoint[];
		/** The mark calls it each time that the chart asks for the place of a point. */
		onPlace: () => void;
	};
	let { points, onPlace }: Props = $props();

	// A mark with rows that draws nothing, thus the tooltip is all of the work.
	const ctx = useChartContext('RowMark');
	const registration = ctx.register({
		read: () => [{ name: '', points, breaks: [] }],
		anchor(_, i) {
			onPlace();
			return [ctx.xScale(i), ctx.yScale(+points[i].y)];
		},
		row: 'rule'
	});
	$effect(() => registration.unregister);
</script>
