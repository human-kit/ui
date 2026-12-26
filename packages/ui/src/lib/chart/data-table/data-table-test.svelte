<script lang="ts">
	import * as Chart from '../index.parts.js';

	let { visibility }: { visibility?: 'screen-reader' | 'visible' } = $props();

	const data = [
		{ name: 'A column with a header that is much wider than the box', value: 3 },
		{ name: 'Another long text of a cell, for a second row of the table', value: 5 }
	];
</script>

<div data-testid="box" style="position: relative; width: 200px; overflow-x: auto;">
	<Chart.Root
		{data}
		x="name"
		y="value"
		xLabel="A column with a header that is much wider than the box"
		yLabel="Another column with a long header"
		width={100}
		height={80}
	>
		<Chart.Plot><Chart.Bar /></Chart.Plot>
		<Chart.DataTable {visibility} />
	</Chart.Root>
</div>
