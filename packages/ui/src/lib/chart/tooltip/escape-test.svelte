<!-- Three points of one line, at (0, 182), (200, 184) and (400, 0) of the plot. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';

	let { onSelect }: { onSelect?: () => void } = $props();
	const data = [
		{ k: 10, v: 90 },
		{ k: 20, v: 80 },
		{ k: 30, v: 1000 }
	];
</script>

<Chart.Root
	{data}
	x="k"
	y="v"
	locale="en-US"
	width={400}
	height={200}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	{onSelect}
	aria-label="Test"
	style="margin: 0; width: 400px"
>
	<Chart.Plot><Chart.Line name="A" /></Chart.Plot>
	<Chart.Tooltip />
</Chart.Root>
