<script lang="ts">
	import { Table } from '../index.js';
	import type { TableRootProps } from '../types.js';

	type Props = Omit<TableRootProps, 'children'> & { manual?: boolean; disabledRow?: string };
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
	<Table.Row id={item.id} disabled={item.id === disabledRow}>
		{#each columns as column (column)}
			{#if column === 'zip'}
				<Table.InteractiveCell data-testid="{item.id}-{column}">
					<button type="button" data-testid="delete-{item.id}" onclick={() => remove(item.id)}>
						Delete
					</button>
				</Table.InteractiveCell>
			{:else}
				<Table.Cell data-testid="{item.id}-{column}">{column} of {item.id}</Table.Cell>
			{/if}
		{/each}
	</Table.Row>
{/snippet}

<Table.Root aria-label="Kept focus" selectionMode="multiple" {...root}>
	<Table.Header>
		<Table.Row>
			{#each columns as column (column)}
				<Table.Column id={column}>
					<Table.ColumnHeaderCell data-testid="header-{column}">
						{column}
					</Table.ColumnHeaderCell>
				</Table.Column>
			{/each}
		</Table.Row>
	</Table.Header>
	{#if manual}
		<Table.Body>
			{#each rows as item (item.id)}{@render row(item)}{/each}
		</Table.Body>
	{:else}
		<Table.Body items={rows}>
			{#snippet children(item)}{@render row(item)}{/snippet}
		</Table.Body>
	{/if}
</Table.Root>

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
