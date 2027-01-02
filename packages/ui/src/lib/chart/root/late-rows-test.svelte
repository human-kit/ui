<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	type Row = { name: string; value: number };
	type Props = {
		mark: string;
		/** The rows of the root. */
		data?: Row[];
		/** The rows of the mark. They are `undefined` until they load. */
		rows?: Row[];
	};
	let { mark, data, rows }: Props = $props();

	// Each mark has its own props, and all of them take the rows.
	const Mark = $derived(Chart[mark as 'Line'] as typeof Chart.Line);
</script>

<Chart.Root
	{data}
	x="name"
	y="value"
	xScale={{ type: scaleBand }}
	width={320}
	height={240}
	locale="en-US"
	aria-label="Late rows"
>
	<Chart.Plot>
		<Chart.Axis position="left" />
		<Chart.Axis position="bottom" />
		<Mark data={rows as never} />
	</Chart.Plot>
</Chart.Root>
