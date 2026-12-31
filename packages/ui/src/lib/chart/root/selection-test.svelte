<script lang="ts" module>
	export type Row = { k: string; v: number | null; s?: string };
</script>

<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartPoint } from '../types.js';

	type Props = {
		data: Row[];
		keyed?: boolean;
		/** The rows of a second line with the same series name. */
		second?: Row[];
		/** The rows come from the selection, as a consumer that marks the selected row does. */
		linked?: boolean;
		selected?: ChartPoint<Row> | null;
		onwrite?: (value: ChartPoint<Row> | null) => void;
	};
	let { data, keyed = false, second, linked = false, selected = null, onwrite }: Props = $props();

	// svelte-ignore state_referenced_locally
	let value: ChartPoint<Row> | null = $state(selected);
	const rows = $derived(
		linked ? data.map((row) => ({ ...row, picked: row.k === value?.datum.k })) : data
	);
	const text = $derived(value && [value.key, value.index, value.x, value.y, value.datum.k].join());
</script>

<Chart.Root
	data={rows}
	x={(row, index) => index}
	y="v"
	key={keyed ? 'k' : undefined}
	bind:selected={
		() => value,
		(next) => {
			value = next;
			onwrite?.(next);
		}
	}
	width={400}
	height={200}
	aria-label="Test"
>
	<Chart.Plot>
		<Chart.Line />
		{#if second}<Chart.Line data={second} x={(row: Row, index: number) => index} y="v" />{/if}
	</Chart.Plot>
	<Chart.DataTable />
</Chart.Root>
<output data-testid="selected">{text}</output>
