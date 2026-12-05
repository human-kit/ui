<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth> | undefined>(undefined);
</script>

<div style="width: 640px; overflow-x: auto;">
	<DataGrid.Root
		aria-label="Resizable overflow table"
		bind:columnWidths={currentColumnWidths}
		class="min-w-full border-collapse text-left"
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="name" rowHeader textValue="Name" width={240}>
					<DataGrid.ColumnHeaderCell data-testid="overflow-name-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Name</span>
							<DataGrid.ColumnResizer
								data-testid="overflow-name-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="region" textValue="Region" defaultWidth={180} minWidth={140}>
					<DataGrid.ColumnHeaderCell data-testid="overflow-region-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Region</span>
							<DataGrid.ColumnResizer
								data-testid="overflow-region-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="plan" textValue="Plan">
					<DataGrid.ColumnHeaderCell data-testid="overflow-plan-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Plan</span>
							<DataGrid.ColumnResizer
								data-testid="overflow-plan-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body>
			<DataGrid.Row id="danilo">
				<DataGrid.Cell>Danilo Fernandez</DataGrid.Cell>
				<DataGrid.Cell>Buenos Aires</DataGrid.Cell>
				<DataGrid.Cell>Enterprise</DataGrid.Cell>
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<output data-testid="overflow-column-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths ?? new Map()))}</output
>
