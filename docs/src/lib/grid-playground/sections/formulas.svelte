<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { createFormulas, FormulaBar } from '@human-kit/ui/grid/formula';
	import { ranges } from '@human-kit/ui/grid/range';
	import { rowNumbers } from '@human-kit/ui/grid/row-numbers';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';
	import { money, products } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { narrow, createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	// A quote: the last three columns are formulas.
	let lines = $state.raw(
		products.map((item, i) => ({
			id: i + 1,
			product: item.product,
			qty: 3 + ((i * 7) % 20),
			price: item.price,
			subtotal: 0,
			tax: 0,
			total: 0
		}))
	);
	const formulas = createFormulas(lines, {
		formulas: {
			subtotal: '[price]*[qty]',
			tax: 'ROUND([subtotal]*0.21, 0)',
			total: '[subtotal]+[tax]'
		},
		onFormulaChange: (changes) => log.add(`onFormulaChange: ${JSON.stringify(changes)}`)
	});
	const grid = gridFor(() => lines, { formulas, editing, ranges });

	let columns = $derived(
		defineColumns(
			() => lines,
			[
				rowNumbers(),
				{
					accessorKey: 'product',
					header: t('Producto', 'Product'),
					rowHeader: true,
					width: narrow.current ? 170 : '1fr',
					minWidth: 170,
					edit: true
				},
				{
					accessorKey: 'qty',
					header: t('Cant.', 'Qty'),
					align: 'right',
					defaultWidth: 110,
					resizable: true,
					edit: { min: 0 }
				},
				{
					accessorKey: 'price',
					header: t('Precio', 'Price'),
					align: 'right',
					defaultWidth: 140,
					resizable: true,
					format: (value) => money(value),
					edit: { min: 0 }
				},
				{
					accessorKey: 'subtotal',
					header: 'Subtotal',
					align: 'right',
					defaultWidth: 150,
					resizable: true,
					format: (value) => money(value),
					edit: true
				},
				{
					accessorKey: 'tax',
					header: t('IVA', 'VAT'),
					align: 'right',
					defaultWidth: 140,
					resizable: true,
					format: (value) => money(value),
					edit: true
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					defaultWidth: 150,
					resizable: true,
					format: (value) => money(value),
					edit: true
				}
			]
		)
	);
</script>

<Section id="formulas" {log}>
	<div class="k-bar">
		<div class="flex gap-1">
			<Button.Root
				class="k-btn"
				disabled={!grid.edit.canUndo}
				focusableWhenDisabled
				onclick={() => grid.edit.undo()}
			>
				{t('Deshacer', 'Undo')}
			</Button.Root>
			<Button.Root
				class="k-btn"
				disabled={!grid.edit.canRedo}
				focusableWhenDisabled
				onclick={() => grid.edit.redo()}
			>
				{t('Rehacer', 'Redo')}
			</Button.Root>
		</div>
		<Button.Root class="k-btn" onclick={() => grid.formulas.download()}>
			{t('Bajar Excel con fórmulas', 'Download Excel with formulas')}
		</Button.Root>
	</div>

	<div class="flex min-w-0 flex-col">
		<FormulaBar {grid} />
		<Grid
			{grid}
			{columns}
			aria-label={t('Presupuesto', 'Quote')}
			class="demo-grid"
			style="height: min(28rem, 70dvh)"
			rowHeight={rowHeight()}
			onEdit={(edits) => {
				lines = applyEdits(lines, edits);
				log.add(
					`onEdit: ${edits.map((edit) => `${edit.key} ${JSON.stringify(edit.changes)}`).join(' · ')}`
				);
			}}
		/>
		<GridStatusBar {grid} />
	</div>
</Section>
