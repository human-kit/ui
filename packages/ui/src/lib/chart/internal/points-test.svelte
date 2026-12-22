<script lang="ts" module>
	export type Row = { k: string; x: number; y: number; s: string };

	/** The points `from` to `to` of each series. */
	export function rows(from: number, to: number, series = ['A', 'B']): Row[] {
		return series.flatMap((s, si) =>
			Array.from({ length: to - from }, (_, n) => {
				const i = from + n;
				return { k: `${s}${i}`, x: i, y: ((i * 7) % 13) + si * 20, s };
			})
		);
	}
</script>

<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	let {
		id = 't',
		data = rows(0, 4),
		mark = 'line',
		r,
		radius
	}: {
		id?: string;
		data?: Row[];
		mark?: 'line' | 'area' | 'dot' | 'bar' | 'arc';
		r?: number;
		radius?: number;
	} = $props();

	const category = (row: Row) => `c${row.x}`;
</script>

<button data-testid="before">Before</button>
<Chart.Root
	{id}
	{data}
	x={mark === 'bar' || mark === 'arc' ? category : 'x'}
	xScale={mark === 'bar' || mark === 'arc' ? { type: scaleBand } : undefined}
	y="y"
	series="s"
	key="k"
	locale="en-US"
	width={400}
	height={200}
>
	<Chart.Title>Test chart</Chart.Title>
	<Chart.Plot>
		{#if mark === 'area'}
			<Chart.Area {r} />
		{:else if mark === 'dot'}
			<Chart.Dot {r} />
		{:else if mark === 'bar'}
			<Chart.Bar {radius} />
		{:else if mark === 'arc'}
			<Chart.Arc />
		{:else}
			<Chart.Line {r} />
		{/if}
	</Chart.Plot>
</Chart.Root>
