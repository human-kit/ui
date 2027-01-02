<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridRootProps } from '../types.js';

	type Props = Omit<DataGridRootProps, 'children'> & { manual?: boolean; disabledRow?: string };
	let { manual = false, disabledRow, ...root }: Props = $props();

	type Row = { id: string };
	// Raw: a row that changes its place keeps its object, as in most tables.
	let rows = $state.raw<Row[]>(['a', 'b', 'c', 'd'].map((id) => ({ id })));
	let columns = $state.raw(['name', 'city', 'zip']);
	let other = $state<HTMLInputElement>();

	function remove(id: string) {
		rows = rows.filter((row) => row.id !== id);
	}
</script>

{#snippet row(item: Row)}
	<DataGrid.Row id={item.id} disabled={item.id === disabledRow}>
		{#each columns as column (column)}
			{#if column === 'zip'}
				<DataGrid.InteractiveCell data-testid="{item.id}-{column}">
					<button type="button" data-testid="delete-{item.id}" onclick={() => remove(item.id)}>
						Delete
					</button>
				</DataGrid.InteractiveCell>
			{:else}
				<DataGrid.Cell data-testid="{item.id}-{column}">{column} of {item.id}</DataGrid.Cell>
			{/if}
		{/each}
	</DataGrid.Row>
{/snippet}

<DataGrid.Root aria-label="Kept focus" selectionMode="multiple" {...root}>
	<DataGrid.Header>
		<DataGrid.Row>
			{#each columns as column (column)}
				<DataGrid.Column id={column}>
					<DataGrid.ColumnHeaderCell data-testid="header-{column}">
						{column}
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			{/each}
		</DataGrid.Row>
	</DataGrid.Header>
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

<button type="button" data-testid="reverse" onclick={() => (rows = [...rows].reverse())}>
	reverse
</button>
<button
	type="button"
	data-testid="reverse-columns"
	onclick={() => (columns = [...columns].reverse())}
>
	reverse-columns
</button>
<button type="button" data-testid="drop-city" onclick={() => (columns = ['name', 'zip'])}>
	drop-city
</button>
<button type="button" data-testid="remove-b" onclick={() => remove('b')}>remove-b</button>
<button type="button" data-testid="remove-d" onclick={() => remove('d')}>remove-d</button>
<button type="button" data-testid="clear" onclick={() => (rows = [])}>clear</button>
<button
	type="button"
	data-testid="remove-b-and-focus"
	onclick={() => {
		remove('b');
		other?.focus();
	}}
>
	remove-b-and-focus
</button>
<input bind:this={other} data-testid="other" aria-label="Other" />
