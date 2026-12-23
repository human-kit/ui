<script lang="ts">
	import { Table } from '@human-kit/ui';

	const deployments = [
		{ id: 'dep-1', service: 'Checkout API', owner: 'Infra', status: 'Healthy' },
		{ id: 'dep-2', service: 'Identity Worker', owner: 'Platform', status: 'Rolling' },
		{ id: 'dep-3', service: 'Billing Queue', owner: 'Finance', status: 'Healthy' },
		{ id: 'dep-4', service: 'Session Cache', owner: 'Platform', status: 'Degraded' },
		{ id: 'dep-5', service: 'Audit Trail', owner: 'Security', status: 'Rolling' }
	];

	const columns = [
		{ id: 'service', label: 'Service', rowHeader: true },
		{ id: 'owner', label: 'Owner' },
		{ id: 'status', label: 'Status' }
	];

	const headerCellClass =
		'px-3 py-1.5 text-sm text-neutral-900 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-white dark:data-[focus-visible=true]:outline-white';
	const cellClass =
		'px-3 py-1.5 text-sm text-neutral-600 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-300 dark:data-[focus-visible=true]:outline-white';
</script>

<div
	class="w-full overflow-x-auto border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
>
	<Table.Root
		aria-label="Deployments table"
		class="min-w-full border-collapse text-left [&_tbody_th]:font-medium [&_thead_th]:font-normal"
	>
		<Table.Header>
			<Table.Row class="border-b border-neutral-200 dark:border-neutral-800">
				{#each columns as column (column.id)}
					<Table.Column id={column.id} rowHeader={column.rowHeader} textValue={column.label}>
						<Table.ColumnHeaderCell class={headerCellClass}>
							{column.label}
						</Table.ColumnHeaderCell>
					</Table.Column>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each deployments as deployment (deployment.id)}
				<Table.Row
					id={deployment.id}
					class="border-b border-neutral-100 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-800 dark:data-[focus-visible=true]:outline-white"
				>
					<Table.Cell
						class="px-3 py-1.5 text-sm font-medium text-neutral-900 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-white dark:data-[focus-visible=true]:outline-white"
					>
						{deployment.service}
					</Table.Cell>
					<Table.Cell class={cellClass}>{deployment.owner}</Table.Cell>
					<Table.Cell class={cellClass}>{deployment.status}</Table.Cell>
				</Table.Row>
			{/each}
			<Table.EmptyState>
				<span class="block px-3 py-4 text-sm text-neutral-500 dark:text-neutral-400">
					No deployments found.
				</span>
			</Table.EmptyState>
		</Table.Body>
		<Table.Footer>
			<Table.Row class="bg-neutral-50 dark:bg-neutral-800/50">
				<Table.Cell class="px-3 py-1.5 text-sm font-medium text-neutral-900 dark:text-white">
					Total
				</Table.Cell>
				<Table.Cell class={cellClass}>{deployments.length} services</Table.Cell>
				<Table.Cell class={cellClass} />
			</Table.Row>
		</Table.Footer>
	</Table.Root>
</div>
