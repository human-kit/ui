<script lang="ts">
	import { DataGrid } from '../index.js';

	type Item = { id: string; section: boolean; label: string };

	// A group's header before every ten rows, 40px high against the rows' 32px.
	const items: Item[] = [];
	for (let index = 0; index < 300; index += 1) {
		if (index % 10 === 0)
			items.push({ id: `group-${index}`, section: true, label: `Group ${index}` });
		items.push({ id: `row-${index}`, section: false, label: `Label ${index}` });
	}
</script>

<div data-testid="scroller" style="height: 320px; overflow: auto;">
	<DataGrid.Root aria-label="Positioned rows" keyboardNavigation="row">
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="label" rowHeader textValue="Label">
					<DataGrid.ColumnHeaderCell>Label</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body
			{items}
			isSectionItem={(item) => item.section}
			virtualizer={{ rowHeight: 32, sectionRowHeight: 40, overscan: 8 }}
		>
			{#snippet children(item)}
				{#if item.section}
					<DataGrid.SectionRow id={item.id} data-item-id={item.id} style="height: 40px;">
						{item.label}
					</DataGrid.SectionRow>
				{:else}
					<DataGrid.Row id={item.id} data-item-id={item.id} style="height: 32px;">
						<DataGrid.Cell>{item.label}</DataGrid.Cell>
					</DataGrid.Row>
				{/if}
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>
