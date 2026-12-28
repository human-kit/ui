<script lang="ts">
	import { getContext } from 'svelte';
	import { Grid, type CellCtx, type CheckboxCtx, gridFor, type GridProps } from './index.js';
	import LocaleProvider from '../locale-provider/locale-provider.svelte';

	type Row = { id: number; name: string; note: string; amount: number; parts: number };
	let {
		count = 500,
		options = {},
		locale
	}: { count?: number; options?: Partial<GridProps<Row>>; locale?: string } = $props();
	const text = 'One line of text that wraps. ';
	let items = $state(
		Array.from({ length: (() => count)() }, (_, i) => ({
			id: i,
			name: `Row ${i}`,
			note: text.repeat(1 + ((i * 7) % 6)),
			amount: i,
			parts: i % 5 === 0 ? 3 : 1
		}))
	);
	let hot = $state(-1);
	let total = $state(10);
	const grid = gridFor(() => options.items ?? items);
	const rest = $derived.by(() => {
		const { items: _, ...others } = options;
		// The tests give any prop of a grid. This type lets the spread go with the handle.
		return others as Pick<GridProps<Row>, 'columns' | 'rowHeight' | 'isRowDisabled'>;
	});
	Object.assign(globalThis, {
		features: {
			grid,
			hot: (n: number) => (hot = n),
			total: (n: number) => (total = n),
			rename: (i: number, name: string) => (items[i].name = name)
		}
	});
	void getContext;
</script>

{#snippet sum()}<strong data-testid="sum">{total} total</strong>{/snippet}
{#snippet box({ checked, header }: CheckboxCtx)}<i data-testid={header ? 'head-mark' : 'mark'}
		>{checked === 'mixed' ? 'some' : checked ? 'yes' : 'no'}</i
	>{/snippet}
{#snippet strong({ row }: CellCtx<Row>)}<b>{row.name}</b>{/snippet}
{#snippet body()}
	<Grid
		{grid}
		aria-label="Features"
		selectionMode="multiple"
		style="width:600px;height:400px"
		renderCheckbox={box}
		columns={[
			{ id: 'pick', kind: 'selection', width: 50 },
			{ id: 'name', header: 'Name', rowHeader: true, width: 120, renderCell: strong },
			{ id: 'note', header: 'Note', resizable: true, sortable: true },
			{ id: 'amount', header: 'Amount', width: 90 }
		]}
		footer={[{ name: 'Sum', amount: sum }]}
		rowAttributes={(r) => ({ 'data-hot': r.id === hot })}
		{...rest}
	/>
{/snippet}
{#if locale}<LocaleProvider {locale}>{@render body()}</LocaleProvider>{:else}{@render body()}{/if}
