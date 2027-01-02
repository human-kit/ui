<script lang="ts">
	import { Table } from '../index.js';
	import type { TableKeyboardNavigation } from '../root/context.svelte.js';

	type Props = {
		keyboardNavigation?: TableKeyboardNavigation;
		recycle?: boolean;
		onSelectionChange?: (keys: Set<string | number>) => void;
	};
	let { keyboardNavigation = 'grid', recycle = false, onSelectionChange }: Props = $props();

	let rows = $state.raw(Array.from({ length: 1000 }, (_, index) => ({ id: index })));
</script>

<div data-testid="scroller" style="height: 320px; overflow: auto;">
	<Table.Root
		aria-label="Long list"
		selectionMode="multiple"
		selectionBehavior="replace"
		style="border-collapse: collapse;"
		{keyboardNavigation}
		{onSelectionChange}
	>
		<Table.Header>
			<Table.Row>
				{#each ['name', 'note'] as column (column)}
					<Table.Column id={column}>
						<Table.ColumnHeaderCell>{column}</Table.ColumnHeaderCell>
					</Table.Column>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body items={rows} virtualizer={{ rowHeight: 32, overscan: 4, recycle }}>
			{#snippet children(row)}
				<Table.Row id={row.id} data-item-id={row.id} style="height: 32px;">
					<Table.Cell data-testid="name-{row.id}" style="padding: 0;">Row {row.id}</Table.Cell>
					<Table.InteractiveCell style="padding: 0;">
						<input aria-label="Note" data-testid="note-{row.id}" style="height: 20px;" />
					</Table.InteractiveCell>
				</Table.Row>
			{/snippet}
		</Table.Body>
	</Table.Root>
</div>

<button
	type="button"
	data-testid="add-first"
	onclick={() =>
		(rows = [...Array.from({ length: 100 }, (_, index) => ({ id: 2000 + index })), ...rows])}
>
	add-first
</button>
