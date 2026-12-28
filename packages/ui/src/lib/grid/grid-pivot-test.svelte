<script lang="ts">
	import { gridTools } from './agent.js';
	import { menus } from './menu/index.js';
	import { pivoting, PivotPanel, type PivotDrill } from './pivot/index.js';
	import { Grid, gridFor, pivotFor, type PivotModel } from './index.js';

	type Order = {
		id: number;
		country: string;
		status: string;
		date: Date;
		total: number;
		qty: number;
	};
	let {
		model,
		panel = false,
		defer = false,
		locale,
		limit,
		drill,
		data,
		log = []
	}: {
		model?: PivotModel<Order>;
		panel?: boolean;
		defer?: boolean;
		locale?: string;
		limit?: number;
		drill?: false | ((drill: PivotDrill<Order>) => void);
		data?: Order[];
		log?: unknown[];
	} = $props();

	const COUNTRIES = ['Argentina', 'Chile'];
	const STATUS = ['open', 'paid', 'void'];
	/** 12 orders. The total is 10 × the position, from 10 to 120. */
	const make = (): Order[] =>
		Array.from({ length: 12 }, (_, i) => ({
			id: i,
			country: COUNTRIES[i % 2],
			status: STATUS[i % 3],
			date: new Date(2023 + (i < 6 ? 0 : 1), i % 12, 15),
			total: (i + 1) * 10,
			qty: (i % 4) + 1
		}));
	// svelte-ignore state_referenced_locally
	let items = $state.raw(data ?? make());
	const grid = gridFor(() => items, { pivoting, menus });
	// svelte-ignore state_referenced_locally
	let pivot = $state.raw(
		pivotFor(
			() => items,
			model ?? { rows: ['country'], columns: ['status'], values: [{ field: 'total', fn: 'sum' }] }
		)
	);

	Object.assign(globalThis, {
		pivoted: () => ({
			grid,
			get model() {
				return pivot;
			},
			set: (next: PivotModel<Order>) => (pivot = next),
			setItems: (next: Order[]) => (items = next),
			items: () => items,
			tools: (access?: 'read') => gridTools(grid, { name: 'orders', access })
		})
	});
</script>

<div style="display: flex; gap: 8px">
	<Grid
		{grid}
		bind:pivot
		{locale}
		pivotColumnLimit={limit}
		pivotDrill={drill}
		onPivotChange={(next) => log.push(next)}
		aria-label="Orders"
		style="height: 420px; width: 640px"
		columns={[
			{ accessorKey: 'country', header: 'Country', sortable: true },
			{ accessorKey: 'status', header: 'Status' },
			{ accessorKey: 'date', header: 'Date', format: (d) => d.getFullYear().toString() },
			{ accessorKey: 'total', header: 'Total', format: (v) => `$${v}` },
			{ accessorKey: 'qty', header: 'Qty' }
		]}
	/>
	{#if panel}
		<PivotPanel {grid} {defer} style="width: 260px; height: 640px" />
	{/if}
</div>
