<script lang="ts">
	import { gridTools } from './agent.js';
	import { editing } from './edit/index.js';
	import { grouping, GroupPanel } from './group/index.js';
	import { ranges } from './range/index.js';
	import { gridFor, Grid, groupsFor, type Expansion, type GridProps } from './index.js';

	type Order = { id: number; country: string; state: string; total: number; qty: number };
	let {
		count = 24,
		by = ['country'],
		display = 'column',
		totals = 'none',
		grand = 'none',
		pinned = false,
		sticky = false,
		expanded,
		selects,
		panel = false,
		locale,
		dir,
		height = 600,
		sections = false,
		pinGroup = false,
		named = false,
		always,
		log = []
	}: {
		count?: number;
		by?: string[];
		display?: 'column' | 'columns' | 'rows';
		totals?: 'top' | 'bottom' | 'none';
		grand?: 'top' | 'bottom' | 'none';
		pinned?: boolean;
		sticky?: boolean;
		expanded?: Expansion;
		selects?: GridProps['groupSelects'];
		panel?: boolean;
		locale?: string;
		dir?: 'rtl';
		height?: number;
		sections?: boolean;
		pinGroup?: boolean;
		named?: boolean;
		always?: GridProps['groupValues'];
		log?: unknown[];
	} = $props();

	const countries = ['Argentina', 'Brasil', 'Chile'];
	const make = (n: number): Order[] =>
		Array.from({ length: n }, (_, i) => ({
			id: i,
			country: countries[i % 3],
			state: i % 2 ? 'paid' : 'open',
			total: i + 1,
			qty: 2
		}));
	// svelte-ignore state_referenced_locally
	let items = $state.raw(make(count));
	const grid = gridFor(() => items, { grouping, editing, ranges });
	// svelte-ignore state_referenced_locally
	let groupBy = $state.raw(groupsFor(() => items, by as never));

	$effect(() => {
		(window as unknown as Record<string, unknown>).grouped = () => ({
			grid,
			get items() {
				return items;
			},
			get groupBy() {
				return groupBy;
			},
			setGroupBy: (ids: string[]) => (groupBy = ids as never),
			setItems: (next: Order[]) => (items = next),
			tools: () => gridTools(grid, { name: 'orders' })
		});
	});
</script>

{#snippet title({ group }: { group: { label: string } })}<b>{group.label}</b>{/snippet}

<div {dir} style="width:800px">
	{#if panel}
		<GroupPanel {grid} />
	{/if}
	<Grid
		{grid}
		{locale}
		aria-label="Orders"
		selectionMode="multiple"
		rowHeight={32}
		style="height:{height}px"
		bind:groupBy
		defaultExpanded={expanded}
		groupDisplay={display}
		groupTotals={totals}
		grandTotal={grand}
		pinGrandTotal={pinned}
		stickyGroups={sticky}
		groupSelects={selects}
		groupValues={always}
		group={named ? title : undefined}
		groupColumn={pinGroup ? { pin: 'left' } : undefined}
		isSection={sections ? (row) => row.id % 12 === 0 : undefined}
		sectionText={(row) => `Block ${row.id / 12 + 1}`}
		onExpandedChange={(state) => log.push(['expanded', state])}
		onGroupByChange={(ids) => log.push(['groupBy', ids])}
		onEdit={(edits) => {
			log.push(['edit', edits.map((e) => [e.key, e.changes])]);
			items = items.map((row) => {
				const edit = edits.find((e) => e.key === row.id);
				return edit ? { ...row, ...edit.changes } : row;
			});
		}}
		columns={[
			{ id: 'pick', kind: 'selection', width: 44 },
			{ accessorKey: 'id', header: 'Number', rowHeader: true },
			{ accessorKey: 'country', header: 'Country', edit: true, sortable: true },
			{ accessorKey: 'state', header: 'State' },
			{ accessorKey: 'total', header: 'Total', sortable: true, edit: true, aggregate: 'sum' },
			{
				accessorKey: 'qty',
				header: 'Quantity',
				aggregate: (values) => `${values.length} lines`
			}
		]}
	/>
</div>
