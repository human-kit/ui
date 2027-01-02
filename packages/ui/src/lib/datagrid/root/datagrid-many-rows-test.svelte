<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridContext } from './context.svelte.js';
	import type { DataGridRootProps } from '../types.js';

	type Props = Omit<DataGridRootProps, 'children'> & {
		count?: number;
		firstId?: number;
		/** Columns after the six with a name. */
		extraColumns?: number;
		manual?: boolean;
		header?: boolean;
		resizer?: boolean;
		virtual?: boolean;
		/** A checkbox for all the rows in the first header cell. */
		checkbox?: boolean;
		onContext?: (context: DataGridContext) => void;
	};
	let {
		count = 3,
		firstId = 1,
		extraColumns = 0,
		manual = false,
		header = true,
		resizer = false,
		virtual = false,
		checkbox = false,
		onContext,
		...root
	}: Props = $props();

	// Raw: a row that changes its place keeps its object, as in most tables.
	let context = $state.raw<DataGridContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});

	let rows = $state.raw(
		Array.from({ length: (() => count)() }, (_, index) => ({ id: index + firstId }))
	);
	const columns = $derived([
		...['name', 'city', 'zip', 'phone', 'mail', 'note'],
		...Array.from({ length: extraColumns }, (_, index) => `extra-${index}`)
	]);
</script>

{#snippet row(item: { id: number })}
	<DataGrid.Row id={item.id} data-testid="row-{item.id}">
		{#each columns as column (column)}
			<DataGrid.Cell>{column} {item.id}</DataGrid.Cell>
		{/each}
	</DataGrid.Row>
{/snippet}

<DataGrid.Root aria-label="Many rows" selectionMode="multiple" bind:context {...root}>
	{#if header}
		<DataGrid.Header>
			<DataGrid.Row>
				{#each columns as column (column)}
					<DataGrid.Column id={column}>
						<DataGrid.ColumnHeaderCell data-testid="header-{column}">
							{#if checkbox && column === 'name'}<DataGrid.Checkbox
								/>{/if}{column}{#if resizer}<DataGrid.ColumnResizer
									data-testid="resizer-{column}"
								/>{/if}
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
	{/if}
	{#if manual}
		<DataGrid.Body>
			{#each rows as item (item.id)}{@render row(item)}{/each}
		</DataGrid.Body>
	{:else}
		<DataGrid.Body items={rows} virtualizer={virtual ? { rowHeight: 24 } : undefined}>
			{#snippet children(item)}{@render row(item)}{/snippet}
		</DataGrid.Body>
	{/if}
</DataGrid.Root>

<button type="button" onclick={() => (rows = [...rows].reverse())}>Reverse</button>
<button type="button" onclick={() => (rows = rows.map((row) => ({ ...row })))}>Edit</button>
<button type="button" onclick={() => (rows = rows.slice(1))}>Remove first</button>
<button type="button" onclick={() => (rows = [{ id: 1000 }, ...rows])}>Add first</button>
