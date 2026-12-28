<script lang="ts">
	import { detail } from './detail/index.js';
	import { grouping } from './group/index.js';
	import { ranges } from './range/index.js';
	import { gridFor, Grid, keySet } from './index.js';

	let {
		count = 200,
		keep = false,
		groups = false,
		fixed,
		open = [],
		rowHeight = 32,
		log = []
	}: {
		count?: number;
		keep?: boolean;
		groups?: boolean;
		fixed?: number;
		open?: number[];
		rowHeight?: number | 'auto';
		log?: unknown[];
	} = $props();

	// svelte-ignore state_referenced_locally
	let items = $state.raw(
		Array.from({ length: count }, (_, i) => ({
			id: i,
			client: `Client ${i}`,
			country: i % 2 ? 'Chile' : 'Brasil',
			lines: (i % 3) + 1
		}))
	);
	const grid = gridFor(() => items, {
		detail,
		ranges,
		grouping: (() => groups)() ? grouping : undefined
	});
	// svelte-ignore state_referenced_locally
	let detailKeys = $state.raw(keySet(open));

	$effect(() => {
		(window as unknown as Record<string, unknown>).detailed = () => ({
			grid,
			get items() {
				return items;
			},
			get keys() {
				return detailKeys;
			},
			setKeys: (keys: number[]) => (detailKeys = keySet(keys))
		});
	});
</script>

<div style="width:600px">
	<Grid
		{grid}
		groupBy={groups ? ['country'] : undefined}
		aria-label="Orders"
		{rowHeight}
		style="height:400px"
		detailKeepAlive={keep}
		detailHeight={fixed}
		hasDetail={(row) => row.id !== 1}
		bind:detailKeys
		onDetailKeysChange={(keys) => log.push([...keys])}
		columns={[
			{ accessorKey: 'client', header: 'Client', rowHeader: true },
			{ accessorKey: 'country', header: 'Country' }
		]}
	>
		{#snippet rowDetail({ row, close })}
			<div style="padding:8px">
				<input aria-label="Note {row.id}" />
				<button type="button" onclick={close}>Close</button>
				{#each { length: row.lines } as _, line (line)}
					<p style="margin:0;height:30px">Line {line + 1} of {row.client}</p>
				{/each}
				{#if row.id === 0}
					<Grid
						aria-label="Lines"
						items={[
							{ id: 1, item: 'Pen' },
							{ id: 2, item: 'Ink' }
						]}
						{ranges}
						rowHeight={24}
						style="height:80px"
						columns={[{ accessorKey: 'item', header: 'Item', rowHeader: true }]}
					/>
				{/if}
			</div>
		{/snippet}
	</Grid>
</div>
