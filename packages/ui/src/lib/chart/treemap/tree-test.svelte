<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { Component } from 'svelte';

	type Row = { id: string; up?: string | null; name?: string; sales?: number | null };

	const DEFAULT: Row[] = [
		{ id: 'eu', name: 'Europe' },
		{ id: 'fr', up: 'eu', name: 'France', sales: 30 },
		{ id: 'es', up: 'eu', name: 'Spain', sales: 20 },
		{ id: 'as', name: 'Asia' },
		{ id: 'jp', up: 'as', name: 'Japan', sales: 50 }
	];

	let {
		data = DEFAULT,
		shape = 'treemap',
		width = 400,
		height = 200,
		mark = {}
	}: {
		data?: Row[];
		shape?: 'treemap' | 'sunburst' | 'icicle' | 'pack' | 'tree';
		width?: number;
		height?: number;
		mark?: Record<string, unknown>;
	} = $props();

	const MARKS = {
		treemap: Chart.Treemap,
		sunburst: Chart.Sunburst,
		icicle: Chart.Icicle,
		pack: Chart.Pack,
		tree: Chart.Tree
	};
	// The props of these marks have no common type.
	const Mark = $derived(MARKS[shape] as unknown as Component<Record<string, unknown>>);

	const common = $derived({
		data,
		key: 'id',
		parent: 'up',
		value: 'sales',
		label: (row: Row) => row.name ?? row.id
	} as const);
</script>

<Chart.Root
	id="t"
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px; font: 12px Arial"
	aria-label="Sales"
>
	<Chart.Plot>
		<Mark {...common} {...mark} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
<!-- With nothing after the chart, a browser can put the focus on the chart again. -->
<button>After</button>
