<script lang="ts">
	import type { Component } from 'svelte';
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';

	type Row = { k: string; v: number; s?: string };
	let {
		mark,
		data,
		horizontal = false,
		stacked = false,
		labels = false,
		radius = 0
	}: {
		mark: 'Bar' | 'Line' | 'Area' | 'Dot';
		/** The rows of the mark: the root has none. */
		data: Row[];
		horizontal?: boolean;
		stacked?: boolean;
		labels?: boolean;
		radius?: number;
	} = $props();

	const channels = $derived(horizontal ? { x: 'v', y: 'k' } : { x: 'k', y: 'v' });
	const extra = $derived({
		...(mark === 'Bar' && { labels, radius, layout: stacked ? 'stacked' : 'grouped' }),
		...(mark === 'Area' && { stacked })
	});
	// The props of the four marks have no common type.
	const Mark = $derived(Chart[mark] as unknown as Component<Record<string, unknown>>);
	const band = { type: scaleBand };
</script>

<Chart.Root
	id="own"
	data={[]}
	xScale={horizontal ? undefined : band}
	yScale={horizontal ? band : undefined}
	width={400}
	height={200}
	locale="en-US"
	aria-label="Test"
>
	<Chart.Plot>
		<!-- before the mark: on a server the axis reads the scales before they know the rows -->
		<Chart.Axis position={horizontal ? 'left' : 'bottom'} />
		<Mark {data} {...channels} series="s" {...extra} />
	</Chart.Plot>
</Chart.Root>
