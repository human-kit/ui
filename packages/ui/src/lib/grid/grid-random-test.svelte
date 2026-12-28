<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any -- the test turns modules on at random, so no type can say which ones there are */
	import { untrack } from 'svelte';
	import { Grid } from './index.js';
	import { gridFor } from './handle.svelte.js';
	import { editing } from './edit/index.js';
	import { ranges } from './range/index.js';
	import { grouping } from './group/index.js';
	import { detail } from './detail/index.js';
	import { filtering } from './filter/index.js';
	import { multiSort } from './sort/index.js';
	import { menus } from './menu/index.js';
	import { columnMoving } from './column-move/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { rowPinning } from './pin-rows/index.js';
	import { pagination } from './pagination/index.js';
	import { cellNotes } from './notes/index.js';
	import { renaming } from './rename/index.js';
	import { duplicating } from './duplicate/index.js';
	import { calculating } from './calculated/index.js';
	import { showingValues } from './show-as/index.js';
	import { finding } from './find/index.js';
	import { exporting } from './export/index.js';
	import { tree } from './tree/index.js';
	import { rowSpanning } from './row-span/index.js';
	import { transactions } from './transactions/index.js';
	import { rowDragging, rowDragHandle } from './row-drag/index.js';
	import { rowNumbers } from './row-numbers/index.js';
	import { cellFlash } from './flash/index.js';
	import { cellTooltips } from './tooltip/index.js';
	import { groupEditing } from './group-edit/index.js';
	import { overlays } from './overlays/index.js';
	let { first, init = {}, on = {}, onready }: any = $props();
	let items = $state.raw<any[]>(untrack(() => first));
	const all: any = {
		editing,
		ranges,
		grouping,
		detail,
		filtering,
		sorting: multiSort,
		menus,
		columnMoving,
		headerGroups,
		rowPinning,
		pagination,
		notes: cellNotes,
		renaming,
		duplicating,
		calculating,
		showingValues,
		finding,
		exporting,
		tree,
		rowSpanning,
		transactions,
		rowDragging,
		cellFlash,
		tooltips: cellTooltips,
		groupEditing,
		overlays
	};
	const picked: any = untrack(() => Object.fromEntries(Object.entries(all).filter(([k]) => on[k])));
	const columns: any[] = untrack(() => [
		...(on.rowDragging ? [rowDragHandle()] : []),
		...(on.numbers ? [rowNumbers()] : []),
		...(on.checks ? [{ id: 'sel', kind: 'selection' }] : []),
		{
			id: 'name',
			tree: on.tree || on.inline,
			header: 'Name',
			rowHeader: true,
			width: 140,
			// A check of the value that takes some time, as one that asks a server.
			edit: init.__slow
				? { validate: () => new Promise((done) => setTimeout(() => done(true), 200)) }
				: true,
			rename: !!on.renaming,
			sortable: true,
			resizable: true
		},
		{
			id: 'country',
			header: 'Country',
			...(on.rowSpanning ? { rowSpan: true } : {}),
			width: 110,
			edit: { options: ['AR', 'BR', 'CL', 'UY'] },
			rename: !!on.renaming,
			sortable: true,
			resizable: true
		},
		{
			id: 'total',
			header: 'Total',
			align: 'right',
			width: 100,
			edit: true,
			aggregate: 'sum',
			sortable: true,
			resizable: true,
			rename: !!on.renaming
		},
		{ id: 'done', header: 'Done', width: 80, edit: true, sortable: true },
		{ id: 'date', header: 'Date', width: 120, edit: { type: 'date' }, sortable: true },
		{
			id: 'double',
			header: 'Double',
			width: 100,
			align: 'right',
			accessor: (r: any) => (r.total ?? 0) * 2,
			aggregate: 'avg',
			sortable: true,
			resizable: true
		},
		...Array.from({ length: 12 }, (_, i) => ({
			id: `x${i}`,
			header: `X${i}`,
			width: 90,
			sortable: i % 2 === 0,
			resizable: true,
			accessor: (r: any) => `${r.id}·${i}`
		}))
	]);
	let live: any = $state.raw(untrack(() => init.__live ?? {}));
	const grid: any = gridFor(() => items, picked, columns as any);
	const given: any = untrack(() => ({
		...(on.editing
			? {
					onEdit: (edits: any[]) => {
						const by = new Map(edits.map((e) => [e.key, e.changes]));
						items = items.map((r) => (by.has(r.id) ? { ...r, ...by.get(r.id) } : r));
					}
				}
			: {}),
		...(on.detail ? { rowDetail } : {}),
		...(on.headerGroups
			? {
					columnGroups: [
						{
							id: 'g1',
							header: 'One',
							columns: ['country', { column: 'total', show: 'open' }, 'done']
						},
						{ id: 'g2', header: 'Two', columns: ['x0', 'x1', 'x2'] }
					]
				}
			: {}),
		...(on.rowPinning
			? {
					pinnedTopRows: [
						{ id: 'p1', name: 'Pinned', country: 'AR', total: 1, done: true, date: '2026-01-01' }
					]
				}
			: {}),
		...(on.tree ? { parentKey: 'parent' } : {}),
		...(on.sections ? { isSection: (r: any) => !!r.section, section } : {}),
		...(on.pagination ? { defaultPageSize: 25 } : {}),
		...(on.grouping ? { groupTotals: init.__totals, grandTotal: init.__grand } : {}),
		...Object.fromEntries(Object.entries(init).filter(([k]) => !k.startsWith('__')))
	}));
	$effect(() => {
		onready({
			grid,
			set: (next: any[]) => (items = next),
			get: () => items,
			live: (next: any) => (live = { ...live, ...next }),
			state: () => live
		});
	});
</script>

{#snippet rowDetail({ row }: any)}<p style="margin:0">detail of {row.name}</p>{/snippet}
{#snippet section({ row }: any)}<b>S {row.name}</b>{/snippet}
<div dir={init.__dir} style="height:420px;width:760px">
	<Grid {grid} aria-label="Random" selectionMode="multiple" {...given} {...live} />
</div>
