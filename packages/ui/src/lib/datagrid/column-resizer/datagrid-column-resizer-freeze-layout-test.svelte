<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth> | undefined>(undefined);
</script>

<div style="width: 640px;">
	<DataGrid.Root
		aria-label="Freeze layout table"
		bind:columnWidths={currentColumnWidths}
		class="min-w-full border-collapse text-left"
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="email" rowHeader textValue="Email" minWidth={80}>
					<DataGrid.ColumnHeaderCell>
						<div class="flex items-center justify-between gap-3">
							<span>Email address</span>
							<DataGrid.ColumnResizer
								data-testid="freeze-email-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="group" textValue="Group" minWidth={80}>
					<DataGrid.ColumnHeaderCell>
						<div class="flex items-center justify-between gap-3">
							<span>Group membership</span>
							<DataGrid.ColumnResizer
								data-testid="freeze-group-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body>
			<DataGrid.Row id="danilo">
				<DataGrid.Cell>danilo@example.com</DataGrid.Cell>
				<DataGrid.Cell>Developer relations</DataGrid.Cell>
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<output data-testid="freeze-column-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths ?? new Map()))}</output
>
