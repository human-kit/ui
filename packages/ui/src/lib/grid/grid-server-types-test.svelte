<!--
	A check of the types of server rows. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation on a value of the grid or of the source. The second
	part has one wrong use in each block, and `check` fails when a block has no error.
-->
<script lang="ts">
	import { createFilter } from './data/filter.js';
	import { parseOrder } from './grid-server-fake.js';
	import { serverRows } from './server/index.js';
	import { Grid } from './index.js';

	const orders = serverRows({
		row: parseOrder,
		load: async (request, signal) => {
			for (const key of request.sort) {
				if (key.field === 'amount' && key.direction === 'descending') signal.throwIfAborted();
			}
			const condition = request.filter;
			if (condition && 'field' in condition && condition.field === 'amount') {
				if (condition.op === 'between') condition.value[0].toFixed();
				if (condition.op === '>') condition.value.toFixed();
			}
			if (condition && 'field' in condition && condition.field === 'country')
				if (condition.op === 'contains') condition.value.toUpperCase();
			const grouped = request.groupPath.length < request.groupBy.length;
			if (grouped && request.groupBy[0] === 'country')
				return { groups: [{ value: 'Chile', count: 2, values: { amount: 3 } }] };
			return { rows: [] as unknown[], total: request.end - request.start };
		},
		onSelectionChange: (selection) => {
			selection.keys.map((id) => id.toFixed());
		},
		pivot: ['year']
	});

	// A pivot with its own way to read the names: the field of the value is a field of the rows.
	serverRows({
		row: parseOrder,
		load: async () => ({ rows: [] }),
		pivot: ['country', 'year'],
		pivotColumn: (name) => ({ path: name.split('/').slice(1), field: 'amount' })
	});

	// The filter of a request, as JSON holds it, is a filter of the same rows for `createFilter`.
	serverRows({
		row: () => ({ id: 1, at: new Date(), big: 1n, name: '', qty: 2 }),
		load: async (request) => {
			const table = [{ id: 1, at: new Date(), big: 1n, name: '', qty: 2 }];
			const rows = table.filter(createFilter(table, request.filter));
			const condition = request.filter;
			if (condition && 'field' in condition && condition.field === 'qty')
				if (condition.op === 'between') condition.value[1].toFixed();
			return { rows };
		}
	});

	// A source without a parser gets the type of its rows from `load`.
	const plain = serverRows({
		load: async () => ({ rows: [{ id: 'a', title: 'First', size: 1 }] })
	});

	// A Standard Schema gives the type too, and a row without `id` needs a key.
	const schema = {
		'~standard': {
			version: 1 as const,
			vendor: 'test',
			validate: (value: unknown) => ({ value: value as { code: string; price: number } })
		}
	};
	const coded = serverRows({
		row: schema,
		getKey: (row) => row.code,
		load: async (request) => {
			if (request.sort[0]?.field === 'price') return { rows: [] };
			return { rows: [] };
		}
	});

	async function use() {
		orders.apply({
			update: [{ id: 1, name: 'a', country: 'Peru', year: 2020, amount: 1 }],
			remove: [2]
		});
		orders.setSelection({ mode: 'exclude', keys: [1] });
		orders.setPivot(['country']);
		for (const order of await orders.fetchAll()) order.amount.toFixed();
		for (const row of await plain.fetchAll()) row.title.toUpperCase();
		for (const key of coded.selection.keys) key.toUpperCase();
		orders.query.sort.map((s) => s.field.toUpperCase());
	}
	void use;
</script>

<Grid
	items={orders}
	aria-label="Orders"
	columns={[
		{ accessorKey: 'name', sortable: true },
		{ accessorKey: 'amount', aggregate: 'sum', format: (value) => value.toFixed(2) }
	]}
/>
<Grid
	items={plain}
	aria-label="Plain"
	columns={[{ accessorKey: 'title', format: (value) => value.toUpperCase() }]}
/>
<Grid items={coded} aria-label="Coded" columns={[{ accessorKey: 'code' }]} />

<!-- Wrong uses. -->
<Grid
	items={orders}
	aria-label="w1"
	columns={[
		// @ts-expect-error the rows have no such field
		{ accessorKey: 'amout' }
	]}
/>

<button
	onclick={() => {
		serverRows({
			row: parseOrder,
			load: async (request) => {
				// @ts-expect-error no field has this name
				if (request.sort[0].field === 'amout') return { rows: [] };
				return { rows: [] };
			}
		});
		serverRows({
			row: parseOrder,
			load: async (request) => {
				const filter = request.filter;
				// @ts-expect-error a number field has no text operator
				if (filter && 'field' in filter && filter.field === 'amount' && filter.op === 'contains')
					return { rows: [] };
				return { rows: [] };
			}
		});
		// @ts-expect-error a row without `id` needs `getKey`
		serverRows({ load: async () => ({ rows: [{ code: 'a' }] }) });
		// @ts-expect-error a key of this source is a number
		orders.setSelection({ mode: 'include', keys: ['1'] });
		// @ts-expect-error not a row of the source
		orders.apply({ add: [{ id: 1 }] });
		// @ts-expect-error no field has this name
		orders.setPivot(['nothing']);
		// @ts-expect-error the value of a column is a field of the rows
		serverRows({
			row: parseOrder,
			load: async () => ({ rows: [] }),
			pivotColumn: () => ({ path: [], field: 'amout' })
		});
		serverRows({
			row: parseOrder,
			// @ts-expect-error a response has `rows` or `groups`
			load: async () => ({ items: [] })
		});
	}}>Wrong</button
>
