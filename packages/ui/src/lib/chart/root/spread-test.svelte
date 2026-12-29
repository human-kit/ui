<!-- A chart whose props come from an object, without a binding. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartRootProps } from '../types.js';
	import type { Row } from './selection-test.svelte';

	let { more }: { more: Partial<ChartRootProps<Row>> & Record<string, unknown> } = $props();
	const data: Row[] = [
		{ k: 'a', v: 1 },
		{ k: 'b', v: 2 },
		{ k: 'c', v: 3 }
	];
</script>

<Chart.Root
	{data}
	x={(row: Row, index: number) => index}
	y="v"
	key="k"
	width={400}
	height={200}
	aria-label="Test"
	{...more}
>
	<Chart.Plot><Chart.Line /></Chart.Plot>
</Chart.Root>
