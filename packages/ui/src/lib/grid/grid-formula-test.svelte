<script lang="ts">
	import { gridTools } from './agent.js';
	import { editing } from './edit/index.js';
	import { createFormulas, FormulaBar, type CellFormulaText } from './formula/index.js';
	import { Grid, gridFor } from './index.js';
	import { ranges } from './range/index.js';

	type Product = {
		id: number;
		name: string;
		price: number;
		qty: number;
		total: number;
		note: string;
		big: boolean;
	};
	let {
		locale,
		bar = true,
		log = [],
		asked = [],
		answer = true
	}: {
		locale?: string;
		bar?: boolean;
		log?: CellFormulaText[][];
		asked?: unknown[];
		answer?: boolean;
	} = $props();

	/** 6 products. The price is 10 × the key, and the quantity is the key. */
	let items = $state.raw<Product[]>(
		[1, 2, 3, 4, 5, 6].map((id) => ({
			id,
			name: `Item ${id}`,
			price: id * 10,
			qty: id,
			total: 0,
			note: '',
			big: false
		}))
	);
	// svelte-ignore state_referenced_locally
	const formulas = createFormulas(items, {
		formulas: { total: '[price]*[qty]', big: '[qty]>3' },
		onFormulaChange: (changes) => log.push(changes)
	});
	const grid = gridFor(() => items, { formulas, editing, ranges });

	Object.assign(globalThis, {
		formulated: () => ({
			grid,
			formulas,
			items: () => items,
			tools: (access?: 'read') =>
				gridTools(grid, {
					name: 'products',
					access,
					edit: access
						? undefined
						: {
								description: 'Changes products.',
								confirm: (changes) => (asked.push(changes), answer)
							}
				})
		})
	});
</script>

<div style="width: 800px">
	{#if bar}<FormulaBar {grid} />{/if}
	<Grid
		{grid}
		{locale}
		aria-label="Products"
		rowHeight={32}
		style="height: 300px"
		onEdit={(edits) => {
			const next = new Map(edits.map((e) => [e.key, { ...e.row, ...e.changes }]));
			items = items.map((row) => next.get(row.id) ?? row);
		}}
		columns={[
			{ accessorKey: 'name', header: 'Name', edit: true },
			{ accessorKey: 'price', header: 'Price', align: 'right', edit: true },
			{ accessorKey: 'qty', header: 'Quantity', align: 'right', edit: true },
			{ accessorKey: 'total', header: 'Total', align: 'right', edit: true },
			{ accessorKey: 'note', header: 'Note', edit: true },
			{ accessorKey: 'big', header: 'Big', edit: true }
		]}
	/>
</div>
<button type="button">After</button>
