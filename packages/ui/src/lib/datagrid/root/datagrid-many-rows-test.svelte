<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridKeyboardNavigation } from './context.svelte.js';

	type Props = {
		count?: number;
		manual?: boolean;
		header?: boolean;
		keyboardNavigation?: DataGridKeyboardNavigation;
	};
	let { count = 3, manual = false, header = true, keyboardNavigation = 'grid' }: Props = $props();

	// Raw: a row that changes its place keeps its object, as in most tables.
	let rows = $state.raw(Array.from({ length: (() => count)() }, (_, index) => ({ id: index + 1 })));
	const columns = ['name', 'city', 'zip', 'phone', 'mail', 'note'];
</script>

{#snippet row(item: { id: number })}
	<DataGrid.Row id={item.id} data-testid="row-{item.id}">
		{#each columns as column (column)}
			<DataGrid.Cell>{column} {item.id}</DataGrid.Cell>
		{/each}
	</DataGrid.Row>
{/snippet}

<DataGrid.Root aria-label="Many rows" selectionMode="multiple" {keyboardNavigation}>
	{#if header}
		<DataGrid.Header>
			<DataGrid.Row>
				{#each columns as column (column)}
					<DataGrid.Column id={column}>
						<DataGrid.ColumnHeaderCell>{column}</DataGrid.ColumnHeaderCell>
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
		<DataGrid.Body items={rows}>
			{#snippet children(item)}{@render row(item)}{/snippet}
		</DataGrid.Body>
	{/if}
</DataGrid.Root>

<button type="button" onclick={() => (rows = [...rows].reverse())}>Reverse</button>
<button type="button" onclick={() => (rows = rows.slice(1))}>Remove first</button>
<button type="button" onclick={() => (rows = [{ id: 1000 }, ...rows])}>Add first</button>
