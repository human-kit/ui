<!--
	A check of the types of the handle from `gridFor`. `pnpm check` reads this file. It does not run.
	No value of the grid has an annotation, a type argument or `?.`, apart from the module that a
	condition can remove. Each wrong use has a directive, and `check` fails when it has no error.
-->
<script lang="ts">
	import { gridTools } from './agent.js';
	import { editing } from './edit/index.js';
	import { exporting } from './export/index.js';
	import { filtering } from './filter/index.js';
	import { createFormulas, FormulaBar } from './formula/index.js';
	import { grouping, GroupPanel } from './group/index.js';
	import { pagination, GridPagination } from './pagination/index.js';
	import { rowPinning } from './pin-rows/index.js';
	import { pivoting, PivotPanel } from './pivot/index.js';
	import { ranges } from './range/index.js';
	import { rowDragging, rowDraggingWith } from './row-drag/index.js';
	import { serverRows } from './server/index.js';
	import { multiSort } from './sort/index.js';
	import { Grid, gridFor } from './index.js';

	type Order = { id: number; client: string | null; total: number; note?: string };
	type Line =
		{ kind: 'row'; id: number; total: number } | { kind: 'group'; id: string; title: string };
	let { orders, lines, admin }: { orders: Order[]; lines: Line[]; admin: boolean } = $props();
	let people = $state([{ id: 1, name: 'Ada' as string | null }]);

	const grid = gridFor(() => orders, { editing, exporting, filtering, sorting: multiSort });
	const plain = gridFor(() => orders);
	// svelte-ignore state_referenced_locally
	const maybe = gridFor(() => orders, { exporting: admin ? exporting : undefined });
	const fromState = gridFor(() => people, { editing });
	const sectioned = gridFor(() => lines, { ranges });
	const computed = gridFor(() => orders, { exporting }, [
		{ accessorKey: 'client' },
		{ id: 'vat', accessor: (order) => order.total * 0.21 }
	]);
	// Without modules, the columns can be the second argument.
	const columned = gridFor(
		() => orders,
		[{ accessorKey: 'client' }, { id: 'vat', accessor: (order) => order.total * 0.21 }]
	);
	// @ts-expect-error a column that the user can rename needs `renaming`
	gridFor(() => orders, [{ accessorKey: 'client', rename: true }]);
	const source = serverRows({
		load: async () => ({ rows: [] as Order[], total: 0 })
	});
	const remote = gridFor(source, { filtering });
	const either = gridFor(() => (admin ? orders : source), { pagination });
	const paged = gridFor(() => orders, { pagination, grouping, rowPinning });
	const pivoted = gridFor(() => orders, { pivoting, exporting });
	const formulas = createFormulas([{ id: 1, price: 2, total: 0 }], {
		formulas: { total: '[price]*2' }
	});
	const sheet = gridFor([{ id: 1, price: 2, total: 0 }], { formulas, editing });

	// Each variant of the options of a module is a module.
	gridFor(() => orders, { sorting: multiSort, rowDragging });
	gridFor(() => orders, { rowDragging: rowDraggingWith({ label: 'Orders' }) });
	// svelte-ignore state_referenced_locally
	gridFor(orders, { grouping: admin ? grouping : false });
	// svelte-ignore state_referenced_locally
	gridFor(orders, { grouping: null });

	function correct() {
		grid.exports.xlsx();
		grid.edit.undo();
		grid.edit.canUndo.valueOf();
		grid.filtering.set({ field: 'total', op: '>', value: 1 });
		grid.sorting.add('client');
		grid.rowByKey(1)?.total.toFixed();
		grid.selectedRows.map((order) => order.total.toFixed());
		grid.items.map((order) => order.id.toFixed());
		grid.mounted.valueOf();
		gridTools(grid, { name: 'orders' });
		computed.setSort({ column: 'vat', direction: 'ascending' });
		computed.exports.csv();
		columned.setSort({ column: 'vat', direction: 'ascending' });
		fromState.rowByKey(1)?.name?.trim();
		fromState.edit.start(1, 'name');
		sectioned.ranges.copy();
		remote.expansion.setGroupBy(['client']);
		remote.transactions.flush();
		remote.filtering.clear('total');
		either.pagination.page.toFixed();
		either.rowByKey(1)?.total.toFixed();
		paged.pagination.totalKnown.valueOf();
		pivoted.pivot.set({ rows: ['client'], values: [{ field: 'total', fn: 'sum' }] });
		pivoted.pivot.grid?.exports.xlsx();
		sheet.formulas.get(1, 'total');
		// A condition can remove the module: then its member can be `undefined`.
		maybe.exports?.xlsx();
	}

	function missing() {
		// @ts-expect-error `plain` has no `exporting`
		plain.exports.xlsx();
		// @ts-expect-error `plain` has no `editing`
		plain.edit.undo();
		// @ts-expect-error `grid` has no `ranges`
		grid.ranges.copy();
		// @ts-expect-error `grid` has no `grouping`, and its rows are not from a server
		grid.expansion.list();
		// @ts-expect-error `grid` has no `pivoting`
		grid.pivot.set(undefined);
		// @ts-expect-error `grid` has no `pagination`
		grid.pagination.setPage(2);
		// @ts-expect-error server rows bring no export
		remote.exports.xlsx();
		// @ts-expect-error a condition can remove the module
		maybe.exports.xlsx();
		// @ts-expect-error `columned` has no `exporting`
		columned.exports.csv();
		// @ts-expect-error no column has this id
		columned.setSort({ column: 'nope', direction: 'ascending' });
		// @ts-expect-error there is no such format
		grid.exports.pfd();
		// @ts-expect-error there is no such method
		grid.edit.redoAll();
		// @ts-expect-error the handle does not give the element: use `bind:element`
		String(grid.root);
		// @ts-expect-error no column has this id
		grid.sorting.add('nope');
		// @ts-expect-error without columns in the handle, the ids are the fields
		grid.setSort({ column: 'vat', direction: 'ascending' });
		// @ts-expect-error no column has this id
		computed.setSort({ column: 'nope', direction: 'ascending' });
		// @ts-expect-error the field can be `null`
		grid.rowByKey(1)?.client.trim();
		// @ts-expect-error the field is optional
		grid.selectedRows[0].note.trim();
		// @ts-expect-error the field can be `null`, also in items from state
		fromState.rowByKey(1)?.name.trim();
		// @ts-expect-error the rows have no such field
		grid.filtering.set({ field: 'totl', op: '=', value: 1 });
		// @ts-expect-error no module has this name
		gridFor(orders, { editng: editing });
		// @ts-expect-error the formulas are for different rows
		gridFor(orders, { formulas });
		// @ts-expect-error a handle cannot be assigned
		grid.mounted = true;
	}
</script>

<button onclick={correct}>correct</button>
<button onclick={missing}>missing</button>

<!-- Correct: the handle gives the items and the modules, and each prop of a module is there. -->
<Grid
	{grid}
	aria-label="a"
	editMode="row"
	quickFilter="x"
	onEdit={(edits) => {
		edits.map((e) => [e.row.total.toFixed(), e.changes.client?.trim()]);
	}}
	columns={[{ accessorKey: 'client', edit: true }, { accessorKey: 'total' }]}
>
	{#snippet cell_total({ value, row })}{value.toFixed()} {row.client?.trim()}{/snippet}
</Grid>
<Grid grid={paged} aria-label="b" groupBy={['client']} pinnedTopRows={orders} pageSize={20} />
<Grid grid={computed} aria-label="c">
	{#snippet cell_vat({ value })}{String(value)}{/snippet}
</Grid>
<Grid
	grid={sectioned}
	aria-label="d"
	isSection={(line) => line.kind === 'group'}
	sectionText={(line) => line.title}
	columns={[{ accessorKey: 'total' }]}
>
	{#snippet cell_total({ row })}{row.total.toFixed()}{/snippet}
</Grid>
<Grid grid={remote} aria-label="e" groupBy={['client']} quickFilter="x" />
<GroupPanel grid={paged} />
<GroupPanel grid={remote} />
<GridPagination grid={paged} />
<GridPagination grid={either} />
<PivotPanel grid={pivoted} />
<FormulaBar grid={sheet} />

<!-- Correct: the simple form, without a handle. -->
<Grid items={orders} aria-label="f" />
<Grid items={source} aria-label="h" groupBy={['client']} quickFilter="x" />
<Grid items={orders} aria-label="g" {editing} onEdit={(edits) => void edits.length} />

<!-- Wrong: a prop without its module, with a handle. -->
<Grid
	grid={plain}
	aria-label="w1"
	// @ts-expect-error `plain` has no `editing`
	onEdit={() => {}}
/>
<Grid
	grid={plain}
	aria-label="w2"
	// @ts-expect-error `plain` has no `editing`
	editMode="row"
/>
<Grid
	grid={plain}
	aria-label="w3"
	// @ts-expect-error `plain` has no `grouping`
	groupBy={['client']}
/>
<Grid
	grid={plain}
	aria-label="w4"
	// @ts-expect-error `plain` has no `rowPinning`
	pinnedTopRows={orders}
/>
<Grid
	grid={plain}
	aria-label="w5"
	// @ts-expect-error `plain` has no `filtering`
	quickFilter="x"
/>

<!-- Wrong: a prop without its module, with the items. -->
<Grid
	items={orders}
	aria-label="w6"
	// @ts-expect-error no `editing`
	onEdit={() => {}}
/>
<Grid
	items={orders}
	aria-label="w7"
	// @ts-expect-error no `editing`
	editMode="row"
/>
<Grid
	items={orders}
	aria-label="w8"
	// @ts-expect-error no `grouping`
	groupBy={['client']}
/>
<Grid
	items={orders}
	aria-label="w9"
	// @ts-expect-error no `rowPinning`
	pinnedTopRows={orders}
/>
<Grid
	items={orders}
	aria-label="w10"
	// @ts-expect-error no `filtering`
	quickFilter="x"
/>

<!-- Wrong: the handle has the items, the modules and here the columns. -->
<Grid
	grid={plain}
	aria-label="w11"
	// @ts-expect-error the handle has the items
	items={orders}
/>
<Grid
	grid={plain}
	aria-label="w12"
	// @ts-expect-error a module goes in `gridFor`
	sorting={multiSort}
/>
<Grid
	grid={computed}
	aria-label="w13"
	// @ts-expect-error the handle has the columns
	columns={[{ accessorKey: 'client' }]}
/>

<!-- Wrong: a component without its module. -->
<GroupPanel
	// @ts-expect-error `plain` has no `grouping`
	grid={plain}
/>
<GridPagination
	// @ts-expect-error `plain` has no `pagination`
	grid={plain}
/>
<PivotPanel
	// @ts-expect-error `plain` has no `pivoting`
	grid={plain}
/>
<FormulaBar
	// @ts-expect-error `plain` has no `formulas`
	grid={plain}
/>
