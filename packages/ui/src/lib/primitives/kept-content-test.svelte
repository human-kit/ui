<!-- The tables, with the states that take an object: each one comes from a spread. -->
<script lang="ts">
	import { DataGrid } from '../datagrid/index.js';
	import { Table } from '../table/index.js';

	type Props = {
		table: 'Table' | 'DataGrid';
		more: Record<string, unknown>;
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		onContext: (context: any) => void;
	};
	let { table, more, onContext }: Props = $props();

	// The two families have the same parts.
	const Parts = $derived((table === 'Table' ? Table : DataGrid) as typeof Table);
	const columns = ['name', 'role'];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let context = $state<any>();
	$effect(() => {
		if (context) onContext(context);
	});
</script>

<Parts.Root aria-label="Names" selectionMode="multiple" {...more} bind:context>
	<Parts.Header>
		<Parts.Row>
			{#each columns as id (id)}
				<Parts.Column {id} rowHeader={id === 'name'} textValue={id}>
					<Parts.ColumnHeaderCell>
						<Parts.SortTrigger>{id}</Parts.SortTrigger>
						<Parts.ColumnResizer data-testid="resize-{id}" />
					</Parts.ColumnHeaderCell>
				</Parts.Column>
			{/each}
		</Parts.Row>
	</Parts.Header>
	<Parts.Body>
		{#each ['one', 'two'] as id (id)}
			<Parts.Row {id}><Parts.Cell>{id}</Parts.Cell><Parts.Cell>Role</Parts.Cell></Parts.Row>
		{/each}
	</Parts.Body>
</Parts.Root>
