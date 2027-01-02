<script lang="ts">
	import { Table } from '../index.js';
	import type { TableContext } from './context.svelte.js';
	import type { TableRootProps } from '../types.js';

	type Props = Omit<TableRootProps, 'children'> & {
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
		onContext?: (context: TableContext) => void;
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
	let context = $state.raw<TableContext>();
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
	<Table.Row id={item.id} data-testid="row-{item.id}">
		{#each columns as column (column)}
			<Table.Cell>{column} {item.id}</Table.Cell>
		{/each}
	</Table.Row>
{/snippet}

<Table.Root aria-label="Many rows" selectionMode="multiple" bind:context {...root}>
	{#if header}
		<Table.Header>
			<Table.Row>
				{#each columns as column (column)}
					<Table.Column id={column}>
						<Table.ColumnHeaderCell data-testid="header-{column}">
							{#if checkbox && column === 'name'}<Table.Checkbox
								/>{/if}{column}{#if resizer}<Table.ColumnResizer
									data-testid="resizer-{column}"
								/>{/if}
						</Table.ColumnHeaderCell>
					</Table.Column>
				{/each}
			</Table.Row>
		</Table.Header>
	{/if}
	{#if manual}
		<Table.Body>
			{#each rows as item (item.id)}{@render row(item)}{/each}
		</Table.Body>
	{:else}
		<Table.Body items={rows} virtualizer={virtual ? { rowHeight: 24 } : undefined}>
			{#snippet children(item)}{@render row(item)}{/snippet}
		</Table.Body>
	{/if}
</Table.Root>

<button type="button" onclick={() => (rows = [...rows].reverse())}>Reverse</button>
<button type="button" onclick={() => (rows = rows.map((row) => ({ ...row })))}>Edit</button>
<button type="button" onclick={() => (rows = rows.slice(1))}>Remove first</button>
<button type="button" onclick={() => (rows = [{ id: 1000 }, ...rows])}>Add first</button>
