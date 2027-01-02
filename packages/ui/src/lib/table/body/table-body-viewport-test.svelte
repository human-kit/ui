<script lang="ts">
	import { Table } from '../index.js';

	type Props = {
		/** The style of the element around the grid. */
		wrapper?: string;
		/** The height, in px, of the content before and after the grid, in the same scroller. */
		around?: number;
		overscan?: number;
	};
	let { wrapper = '', around = 0, overscan = 4 }: Props = $props();

	const rows = Array.from({ length: 2000 }, (_, index) => ({ id: index }));
</script>

<div data-testid="wrapper" style={wrapper}>
	<div style:height="{around}px">Before the grid</div>
	<Table.Root aria-label="Long list" keyboardNavigation="row" style="border-collapse: collapse;">
		<Table.Header>
			<Table.Row>
				<Table.Column id="name">
					<Table.ColumnHeaderCell>Name</Table.ColumnHeaderCell>
				</Table.Column>
			</Table.Row>
		</Table.Header>
		<Table.Body items={rows} virtualizer={{ rowHeight: 32, overscan }}>
			{#snippet children(row)}
				<Table.Row id={row.id} data-item-id={row.id} style="height: 32px;">
					<Table.Cell style="padding: 0;">Row {row.id}</Table.Cell>
				</Table.Row>
			{/snippet}
		</Table.Body>
	</Table.Root>
	<div style:height="{around}px">After the grid</div>
</div>
