<script lang="ts" module>
	export type Row = { x: number; y: number; s: string };

	/** Two series of `n` points each. */
	export function rows(n: number): Row[] {
		return ['A', 'B'].flatMap((s, si) =>
			Array.from({ length: n }, (_, i) => ({ x: i, y: ((i * 7) % 13) + si * 20, s }))
		);
	}
</script>

<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartPoint } from '../root/context.js';

	let {
		data = rows(60),
		mark = 'line',
		r = 0,
		key,
		onSelect
	}: {
		data?: Row[];
		mark?: 'line' | 'area';
		r?: number;
		key?: 'x';
		onSelect?: (point: ChartPoint<Row>) => void;
	} = $props();

	let focused: ChartPoint<Row> | null = $state(null);
</script>

<button data-testid="before">Before</button>
<Chart.Root
	id="t"
	{data}
	x="x"
	y="y"
	series="s"
	{key}
	width={400}
	height={200}
	bind:focused
	{onSelect}
>
	<Chart.Title>Test chart</Chart.Title>
	<Chart.Plot data-testid="plot">
		{#if mark === 'area'}
			<Chart.Area {r} />
		{:else}
			<Chart.Line {r} />
		{/if}
	</Chart.Plot>
	<Chart.Tooltip />
</Chart.Root>
<button data-testid="after">After</button>
<output data-testid="focused">{focused ? `${focused.series}:${focused.x}` : ''}</output>
