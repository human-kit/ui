<script lang="ts">
	import { GridImport, importerFor, type ImportLimits, type ImportResult } from './import/index.js';
	import { defineColumns, Grid } from './index.js';

	type Order = {
		client: string;
		total: number;
		qty: number;
		date: string;
		state: 'paid' | 'open';
		active: boolean;
	};
	let {
		locale = 'en-US',
		reject = false,
		trigger = true,
		limits,
		dir
	}: {
		locale?: string;
		/** `onImport` fails. */
		reject?: boolean;
		trigger?: boolean;
		limits?: ImportLimits;
		dir?: 'rtl';
	} = $props();

	const first: Order[] = [
		{ client: 'Acme', total: 1200.5, qty: 2, date: '2024-03-01', state: 'paid', active: true }
	];
	let items = $state.raw(first);
	const columns = defineColumns(first, [
		{ accessorKey: 'client', header: 'Client' },
		{
			accessorKey: 'total',
			header: 'Total',
			align: 'right',
			format: (value) => `$${value}`,
			edit: { min: 0 }
		},
		{ accessorKey: 'qty', header: 'Quantity' },
		{ accessorKey: 'date', header: 'Date', filter: 'date' },
		{
			accessorKey: 'state',
			header: 'State',
			edit: {
				options: [
					{ value: 'paid', label: 'Settled' },
					{ value: 'open', label: 'Pending' }
				]
			}
		},
		{ accessorKey: 'active', header: 'Active' }
	]);

	const results: unknown[] = [];
	const importer = importerFor();
	function take(result: ImportResult<Order, keyof Order, 'client'>) {
		results.push(result);
		if (reject) return Promise.reject(new Error('The server said no'));
		items = [...items, ...(result.rows as Order[])];
	}
	(globalThis as unknown as { importTest: unknown }).importTest = {
		results,
		start: (input: File | string) => importer.start(input)
	};
</script>

<div {dir}>
	<GridImport
		{importer}
		{items}
		{columns}
		required={['client']}
		onImport={take}
		{locale}
		{trigger}
		{limits}
	/>
	<Grid {items} {columns} {locale} aria-label="Orders" style="height: 200px" />
</div>
