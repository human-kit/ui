<script lang="ts">
	import { DataGrid } from '../index.js';

	type Props = {
		keyboardNavigation?: 'row' | 'grid';
		selectionBehavior?: 'toggle' | 'replace';
		count?: number;
	};

	let { keyboardNavigation = 'row', selectionBehavior = 'toggle', count = 2000 }: Props = $props();

	type Patient = { id: string; name: string };

	const patients: Patient[] = $derived(
		Array.from({ length: count }, (_, index) => ({
			id: `HC-${String(index + 1).padStart(4, '0')}`,
			name: `Patient ${index + 1}`
		}))
	);
</script>

<!-- The header sticks, the way a long table is usually built. -->
<div data-testid="scroller" style="height: 320px; overflow: auto;">
	<DataGrid.Root
		aria-label="Patients"
		selectionMode="multiple"
		{selectionBehavior}
		{keyboardNavigation}
	>
		<DataGrid.Header class="sticky-head">
			<DataGrid.Row>
				<DataGrid.Column id="record" textValue="Record">
					<DataGrid.ColumnHeaderCell>Record</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="name" rowHeader textValue="Name">
					<DataGrid.ColumnHeaderCell>Name</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body items={patients} virtualizer={{ rowHeight: 32 }}>
			{#snippet children(patient)}
				<DataGrid.Row id={patient.id} data-item-id={patient.id} style="height: 32px;">
					<DataGrid.Cell>{patient.id}</DataGrid.Cell>
					<DataGrid.Cell>{patient.name}</DataGrid.Cell>
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<style>
	:global(.sticky-head [role='columnheader']) {
		position: sticky !important;
		top: 0;
		height: 32px;
		box-sizing: border-box;
		background: white;
	}
</style>
