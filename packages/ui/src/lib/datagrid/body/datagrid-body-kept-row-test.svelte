<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridKeyboardNavigation } from '../root/context.svelte.js';

	type Props = {
		keyboardNavigation?: DataGridKeyboardNavigation;
		recycle?: boolean;
		onSelectionChange?: (keys: Set<string | number>) => void;
	};
	let { keyboardNavigation = 'grid', recycle = false, onSelectionChange }: Props = $props();

	let rows = $state.raw(Array.from({ length: 1000 }, (_, index) => ({ id: index })));
</script>

<div data-testid="scroller" style="height: 320px; overflow: auto;">
	<DataGrid.Root
		aria-label="Long list"
		selectionMode="multiple"
		selectionBehavior="replace"
		style="border-collapse: collapse;"
		{keyboardNavigation}
		{onSelectionChange}
	>
		<DataGrid.Header>
			<DataGrid.Row>
				{#each ['name', 'note'] as column (column)}
					<DataGrid.Column id={column}>
						<DataGrid.ColumnHeaderCell>{column}</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body items={rows} virtualizer={{ rowHeight: 32, overscan: 4, recycle }}>
			{#snippet children(row)}
				<DataGrid.Row id={row.id} data-item-id={row.id} style="height: 32px;">
					<DataGrid.Cell data-testid="name-{row.id}" style="padding: 0;">
						Row {row.id}
					</DataGrid.Cell>
					<DataGrid.InteractiveCell style="padding: 0;">
						<input aria-label="Note" data-testid="note-{row.id}" style="height: 20px;" />
					</DataGrid.InteractiveCell>
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<button
	type="button"
	data-testid="add-first"
	onclick={() =>
		(rows = [...Array.from({ length: 100 }, (_, index) => ({ id: 2000 + index })), ...rows])}
>
	add-first
</button>
