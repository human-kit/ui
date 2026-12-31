<script lang="ts">
	import * as Chart from '../index.parts.js';

	// More rows than a function can take as arguments.
	const data = Array.from({ length: 200_000 }, (_, x) => ({ x, y: x % 101 }));
</script>

<!-- No mark: an element for each row makes a slow test, and the scales read the rows without one. -->
<Chart.Root {data} x="x" y="y" width={400} height={200} locale="en-US" aria-label="Long">
	<Chart.Plot>
		<Chart.Axis position="left" />
	</Chart.Plot>
</Chart.Root>
