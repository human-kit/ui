<script lang="ts">
	import { Table } from '../index.js';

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
	<Table.Root
		aria-label="Patients"
		selectionMode="multiple"
		{selectionBehavior}
		{keyboardNavigation}
	>
		<Table.Header class="sticky-head">
			<Table.Row>
				<Table.Column id="record" textValue="Record">
					<Table.ColumnHeaderCell>Record</Table.ColumnHeaderCell>
				</Table.Column>
				<Table.Column id="name" rowHeader textValue="Name">
					<Table.ColumnHeaderCell>Name</Table.ColumnHeaderCell>
				</Table.Column>
			</Table.Row>
		</Table.Header>
		<Table.Body items={patients} virtualizer={{ rowHeight: 32 }}>
			{#snippet children(patient)}
				<Table.Row id={patient.id} data-item-id={patient.id} style="height: 32px;">
					<Table.Cell>{patient.id}</Table.Cell>
					<Table.Cell>{patient.name}</Table.Cell>
				</Table.Row>
			{/snippet}
		</Table.Body>
	</Table.Root>
</div>

<style>
	:global(.sticky-head th) {
		position: sticky !important;
		top: 0;
		height: 32px;
		box-sizing: border-box;
		background: white;
	}
</style>
