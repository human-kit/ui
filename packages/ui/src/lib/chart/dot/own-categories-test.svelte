<!-- Dots with their own rows on the categories of the bars. The second row has a new category. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
</script>

<Chart.Root
	data={[{ k: 'a', value: 10 }]}
	x="k"
	y="value"
	xScale={{ type: scaleBand }}
	width={200}
	height={100}
	aria-label="Values and targets"
>
	<Chart.Plot>
		<Chart.Bar name="Value" />
		<Chart.Dot
			data={[
				{ k: 'b', target: 7 },
				{ k: 'a', target: 5 }
			]}
			x="k"
			y="target"
			name="Target"
		/>
	</Chart.Plot>
</Chart.Root>
