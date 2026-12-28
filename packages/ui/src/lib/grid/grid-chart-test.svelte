<script lang="ts">
	import { charting, GridChart } from './chart/index.js';
	import { filtering } from './filter/index.js';
	import { grouping } from './group/index.js';
	import { menus } from './menu/index.js';
	import { pivoting } from './pivot/index.js';
	import { ranges } from './range/index.js';
	import { Grid, gridFor, type ChartModel } from './index.js';

	type Order = {
		id: number;
		country: string;
		status: string;
		date: Date;
		total: number;
		qty: number;
	};
	let {
		data,
		model,
		panel = true,
		locale,
		log = []
	}: {
		data?: Order[];
		model?: ChartModel;
		panel?: boolean;
		locale?: string;
		log?: unknown[];
	} = $props();

	const COUNTRIES = ['Argentina', 'Chile', 'Peru'];
	const STATUS = ['open', 'paid'];
	/** 12 orders. The total is 10 × the position, from 10 to 120. */
	const make = (): Order[] =>
		Array.from({ length: 12 }, (_, i) => ({
			id: i,
			country: COUNTRIES[i % 3]!,
			status: STATUS[i % 2]!,
			date: new Date(2024, i, 15),
			total: (i + 1) * 10,
			qty: (i % 4) + 1
		}));
	// svelte-ignore state_referenced_locally
	let items = $state.raw(data ?? make());
	const grid = gridFor(() => items, { charting, ranges, filtering, menus, grouping, pivoting });
	// svelte-ignore state_referenced_locally
	let chart = $state.raw<ChartModel<'country' | 'status' | 'date' | 'total' | 'qty'>>(
		(model ?? {}) as ChartModel<'country'>
	);

	Object.assign(globalThis, {
		charted: () => ({
			grid,
			get model() {
				return chart;
			},
			setItems: (next: Order[]) => (items = next),
			items: () => items
		})
	});
</script>

<div style="display:flex;gap:12px">
	<div style="width:420px">
		<Grid
			{grid}
			bind:chart
			onChartChange={(next) => log.push(next)}
			aria-label="Orders"
			{locale}
			getKey={(order) => order.id}
			style="height:320px"
			rowHeight={28}
			columns={[
				{ accessorKey: 'country', header: 'Country' },
				{ accessorKey: 'status', header: 'Status' },
				{ accessorKey: 'date', header: 'Date' },
				{ accessorKey: 'total', header: 'Total', aggregate: 'sum' },
				{ accessorKey: 'qty', header: 'Qty' }
			]}
		/>
	</div>
	{#if panel}
		<div style="width:520px"><GridChart {grid} height={220} /></div>
	{/if}
</div>
