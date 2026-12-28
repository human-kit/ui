<!--
	A check of the types of the export. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation on a value of the grid. The second part has one wrong
	use in each block, and `check` fails when a block has no error.
-->
<script lang="ts">
	import { exporting } from './export/index.js';
	import { defineColumns, Grid, gridFor } from './index.js';

	const orders = [{ id: 1, client: 'Ada', total: 10, date: new Date(0) }];
	const columns = defineColumns(orders, [
		{ accessorKey: 'client', header: 'Client' },
		{ accessorKey: 'total', header: 'Total' },
		{ accessorKey: 'date', header: 'Date' }
	]);
	const grid = gridFor(() => orders, { exporting }, columns);

	async function use() {
		await grid.exports.csv({ columns: ['client', 'total'], separator: ';' });
		await grid.exports.csv({ values: 'shown', dates: 'iso' });
		await grid.exports.xlsx({
			sheets: [{ name: 'Selected', rows: 'selected' }, { data: 'raw' }],
			cell: (cell) => {
				if (cell.id === 'total' && cell.kind === 'row') return cell.value.toFixed(2);
				if (cell.id === 'date' && cell.kind === 'row') return cell.value.getFullYear();
				if (cell.kind === 'row') cell.row.client.toUpperCase();
			},
			style: (cell) => (cell.id === 'total' ? { bold: true, color: '#FF0000' } : undefined),
			header: ({ id, header }) => (id === 'client' ? header.toUpperCase() : header)
		});
		const file = await grid.exports.pdf({ orientation: 'landscape', fileName: 'orders' });
		file?.size.toFixed();
	}
	async function wrong() {
		// @ts-expect-error -- not a column.
		await grid.exports.csv({ columns: ['nope'] });
		// @ts-expect-error -- not a way to write values.
		await grid.exports.csv({ values: 'raw' });
		// @ts-expect-error -- not a choice of rows.
		await grid.exports.xlsx({ rows: 'some' });
		await grid.exports.csv({
			// @ts-expect-error -- the total is a number.
			cell: (cell) => (cell.id === 'total' && cell.kind === 'row' ? cell.value.trim() : undefined)
		});
		await grid.exports.csv({
			// @ts-expect-error -- a line of a group has no row.
			cell: (cell) => (cell.kind === 'group' ? cell.row.client : undefined)
		});
		await grid.exports.csv({
			// @ts-expect-error -- not a column.
			header: ({ id }) => (id === 'nope' ? '' : undefined)
		});
	}
	void use;
	void wrong;
</script>

<!-- The same types in the prop. -->
<Grid
	items={orders}
	{columns}
	{exporting}
	exportOptions={{
		fileName: 'orders',
		cell: (cell) => {
			if (cell.id === 'total' && cell.kind === 'row') return cell.value.toFixed(2);
		}
	}}
	aria-label="Orders"
/>

<Grid
	items={orders}
	{columns}
	{exporting}
	exportOptions={{
		// @ts-expect-error -- the client is a text.
		cell: (cell) => (cell.id === 'client' && cell.kind === 'row' ? cell.value.toFixed() : undefined)
	}}
	aria-label="Orders"
/>
