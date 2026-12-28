<!--
	A check of the types of formulas. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation on a value of the grid. The second part has one wrong
	use in each block, and `check` fails when a block has no error.
-->
<script lang="ts">
	import { createFormulas, FormulaBar, formulaFunction } from './formula/index.js';
	import { defineColumns, Grid, gridFor } from './index.js';

	const lines = [{ id: 1, client: 'Ada', price: 10, qty: 2, total: 0 }];
	const columns = defineColumns(lines, [
		{ accessorKey: 'client', header: 'Client' },
		{ accessorKey: 'price', header: 'Price' },
		{ accessorKey: 'qty', header: 'Quantity' },
		{ accessorKey: 'total', header: 'Total' }
	]);
	const formulas = createFormulas(lines, {
		formulas: { total: 'TAX([price]*[qty])' },
		functions: { TAX: formulaFunction(['number'], (base) => base * 1.21) },
		onFormulaChange: (changes) => {
			for (const { key, field, formula } of changes) {
				if (field === 'total') void [key?.toFixed(), formula?.startsWith('=')];
			}
		}
	});
	const keyed = createFormulas([{ code: 'a', price: 1 }], { getKey: (row) => row.code });
	const others = createFormulas([{ id: 'x', title: 'Dune' }]);
	const grid = gridFor(() => lines, { formulas }, columns);

	function use() {
		formulas.setFormula(1, 'total', '=[price]');
		formulas.value(1, 'qty');
		keyed.setFormula('a', 'price', null);
		grid.formulas.set(1, 'total', '=[price]*[qty]');
		grid.formulas.setColumn('total', null);
		grid.formulas.edit(1, 'price');
		void grid.formulas.download({ fileName: 'lines' });
		grid.formulas.sheet.functions.has('TAX');
		for (const line of formulas.items()) line.price.toFixed(2);
	}
	function wrong() {
		createFormulas(lines, {
			// @ts-expect-error -- not a field of the rows.
			formulas: { total: '[nope]*2' }
		});
		createFormulas(lines, {
			onFormulaChange: (changes) => {
				// @ts-expect-error -- not a field of the rows.
				void (changes[0].field === 'nope');
			}
		});
		// @ts-expect-error -- rows without `id` need `getKey`.
		createFormulas([{ code: 'a' }]);
		// @ts-expect-error -- the kind of the argument is a number.
		formulaFunction(['number'], (n) => n.toUpperCase());
		// @ts-expect-error -- not a field of the sheet.
		formulas.setFormula(1, 'nope', '=1');
		// @ts-expect-error -- the keys are numbers.
		formulas.setFormula('1', 'total', '=1');
		// @ts-expect-error -- not a column of the grid.
		grid.formulas.set(1, 'nope', '=1');
		// @ts-expect-error -- not a column of the grid.
		grid.formulas.edit(1, 'nope');
	}
</script>

<FormulaBar {grid} />
<Grid {grid} aria-label="Lines" />

<Grid
	items={lines}
	{columns}
	// @ts-expect-error -- the sheet has rows of another type.
	formulas={others}
	aria-label="Lines"
/>

<button type="button" onclick={() => (use(), wrong())}>Run</button>
