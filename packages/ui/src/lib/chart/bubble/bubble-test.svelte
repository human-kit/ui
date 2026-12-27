<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartBubbleProps, ChartRootProps } from '../types.js';

	type Row = { a?: number; b?: number; size?: number | null; city?: string; area?: string };

	const DEFAULT: Row[] = [
		{ a: 100, b: 100, size: 25, city: 'Lima' },
		{ a: 0, b: 0, size: 100, city: 'Quito' }
	];

	let {
		data = DEFAULT,
		width = 200,
		height = 200,
		bubble = {},
		root = {}
	}: {
		data?: Row[];
		width?: number;
		height?: number;
		bubble?: Partial<ChartBubbleProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
	} = $props();
</script>

<Chart.Root
	id="u"
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Cities"
	{...root}
>
	<Chart.Plot>
		<Chart.Bubble {data} x="a" y="b" size="size" {...bubble} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
