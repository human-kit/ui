<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth> | undefined>(undefined);

	const checkboxStyle =
		'display:inline-flex;height:20px;width:20px;align-items:center;justify-content:center;border:1px solid currentColor;border-radius:4px;';
	const indicatorStyle =
		'display:inline-flex;height:14px;width:14px;align-items:center;justify-content:center;';
</script>

<div style="width: 760px;">
	<DataGrid.Root
		aria-label="Resizable table with selection column"
		selectionMode="multiple"
		bind:columnWidths={currentColumnWidths}
		class="min-w-full border-collapse text-left"
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column
					id="selection"
					textValue="Selection"
					width={64}
					minWidth={64}
					maxWidth={64}
				>
					<DataGrid.ColumnHeaderCell data-testid="selection-header-cell">
						<DataGrid.Checkbox style={checkboxStyle} data-testid="selection-header-checkbox">
							<DataGrid.CheckboxIndicator style={indicatorStyle}>
								<svg aria-hidden="true" viewBox="0 0 16 16" style="height:14px;width:14px;">
									<path
										d="M3.75 8.5 6.75 11.5 12.25 5.5"
										fill="none"
										stroke="currentColor"
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
									/>
								</svg>
							</DataGrid.CheckboxIndicator>
						</DataGrid.Checkbox>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="email" rowHeader textValue="Email" minWidth={120}>
					<DataGrid.ColumnHeaderCell>
						<div class="flex items-center justify-between gap-3">
							<span>Email</span>
							<DataGrid.ColumnResizer
								data-testid="selection-email-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="group" textValue="Group" minWidth={100} maxWidth={260}>
					<DataGrid.ColumnHeaderCell>Group</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body>
			<DataGrid.Row id="danilo">
				<DataGrid.Cell>
					<DataGrid.Checkbox style={checkboxStyle} data-testid="selection-row-checkbox">
						<DataGrid.CheckboxIndicator style={indicatorStyle}>
							<svg aria-hidden="true" viewBox="0 0 16 16" style="height:14px;width:14px;">
								<path
									d="M3.75 8.5 6.75 11.5 12.25 5.5"
									fill="none"
									stroke="currentColor"
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
								/>
							</svg>
						</DataGrid.CheckboxIndicator>
					</DataGrid.Checkbox>
				</DataGrid.Cell>
				<DataGrid.Cell>danilo@example.com</DataGrid.Cell>
				<DataGrid.Cell>Developer</DataGrid.Cell>
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<output data-testid="selection-column-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths ?? new Map()))}</output
>
