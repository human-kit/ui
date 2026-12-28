<!--
	A check of the types of the import. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation on a value of the import. The second part has one wrong
	use in each block, and `check` fails when a block has no error.
-->
<script lang="ts">
	import { GridImport, importEs } from './import/index.js';
	import { defineColumns } from './index.js';

	const orders = [
		{ id: 1, client: 'Ada', total: 10, date: new Date(0), state: 'paid' as 'paid' | 'open' }
	];
	const columns = defineColumns(orders, [
		{ accessorKey: 'client', header: 'Client' },
		{ accessorKey: 'total', header: 'Total', importNames: ['Amount'] },
		{ accessorKey: 'date', header: 'Date' },
		{ accessorKey: 'state', header: 'State' }
	]);
	// @ts-expect-error -- a list of titles, not one title.
	defineColumns(orders, [{ accessorKey: 'total', importNames: 'Amount' }]);
</script>

<GridImport
	items={orders}
	{columns}
	required={['client', 'date']}
	messages={{ title: importEs.title }}
	onImport={(result) => {
		for (const row of result.rows) {
			// A required field always has a value.
			row.client.toUpperCase();
			row.date.getFullYear();
			// A different field can be absent.
			row.total?.toFixed();
			const state: 'paid' | 'open' | undefined = row.state;
			void state;
		}
		for (const error of result.errors) {
			const key: 'client' | 'total' | 'date' | 'state' = error.key;
			void key;
			error.line.toFixed();
		}
		result.fileName?.toUpperCase();
	}}
/>

<GridImport
	items={orders}
	{columns}
	onImport={(result) => {
		// @ts-expect-error -- without `required`, each field can be absent.
		result.rows[0].client.toUpperCase();
		// @ts-expect-error -- the id has no column, so the file does not fill it.
		result.rows[0].id?.toFixed();
		// @ts-expect-error -- not a column.
		void (result.errors[0].key === 'nope');
	}}
/>

<GridImport
	items={orders}
	{columns}
	// @ts-expect-error -- not a field.
	required={['nope']}
	onImport={() => {}}
/>

<GridImport
	items={orders}
	{columns}
	// @ts-expect-error -- a result is not a list of rows.
	onImport={(result: typeof orders) => result}
/>
