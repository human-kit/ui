<script lang="ts">
	import { Table } from '../index.js';
	import type {
		TableDisabledBehavior,
		TableKeyboardNavigation,
		TableSelectionBehavior,
		TableSelectionKey,
		TableSelectionMode
	} from '../root/context.svelte.js';
	import type { TableBodyVirtualizer } from '../types.js';

	type DemoRow = {
		id: string;
		email: string;
		group: string;
	};

	const defaultRows: DemoRow[] = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' },
		{ id: 'jasper', email: 'jasper@example.com', group: 'Developer' }
	];

	const checkboxStyle =
		'display:inline-flex;height:20px;width:20px;align-items:center;justify-content:center;border:1px solid currentColor;border-radius:4px;';
	const indicatorStyle =
		'display:inline-flex;height:14px;width:14px;align-items:center;justify-content:center;';

	type CheckboxTestProps = {
		rows?: DemoRow[];
		/** Gives each row its email as its text. */
		namesRows?: boolean;
		selectionMode?: TableSelectionMode;
		keyboardNavigation?: TableKeyboardNavigation;
		selectionBehavior?: TableSelectionBehavior;
		disabledBehavior?: TableDisabledBehavior;
		disallowEmptySelection?: boolean;
		disabledKeys?: Iterable<TableSelectionKey>;
		initialSelectedKeys?: Iterable<TableSelectionKey>;
		useItemsMode?: boolean;
		virtualizer?: TableBodyVirtualizer;
		containerHeight?: string;
	};

	let {
		rows = defaultRows,
		namesRows = false,
		selectionMode = 'multiple',
		keyboardNavigation = 'grid',
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		disallowEmptySelection = false,
		disabledKeys,
		initialSelectedKeys,
		useItemsMode = false,
		virtualizer,
		containerHeight = '160px'
	}: CheckboxTestProps = $props();

	let currentSelectedKeys = $state<Set<TableSelectionKey>>(
		new Set((() => initialSelectedKeys ?? [])())
	);
</script>

<div style={useItemsMode ? `max-height:${containerHeight};overflow:auto;` : undefined}>
	<Table.Root
		aria-label="Users table"
		{selectionMode}
		{keyboardNavigation}
		{selectionBehavior}
		{disabledBehavior}
		{disallowEmptySelection}
		bind:selectedKeys={currentSelectedKeys}
		{disabledKeys}
	>
		<Table.Header>
			<Table.Row>
				<Table.Column id="selection" textValue="Selection">
					<Table.ColumnHeaderCell data-testid="selection-header-cell">
						<Table.Checkbox style={checkboxStyle} data-testid="header-checkbox">
							<Table.CheckboxIndicator style={indicatorStyle}>
								<svg aria-hidden="true" viewBox="0 0 16 16" class="h-3.5 w-3.5">
									<path
										d="M3.75 8.5 6.75 11.5 12.25 5.5"
										fill="none"
										stroke="currentColor"
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
									/>
								</svg>
							</Table.CheckboxIndicator>
						</Table.Checkbox>
					</Table.ColumnHeaderCell>
				</Table.Column>
				<Table.Column id="email" rowHeader textValue="Email">
					<Table.ColumnHeaderCell>Email</Table.ColumnHeaderCell>
				</Table.Column>
				<Table.Column id="group" textValue="Group">
					<Table.ColumnHeaderCell>Group</Table.ColumnHeaderCell>
				</Table.Column>
			</Table.Row>
		</Table.Header>

		{#if useItemsMode}
			<Table.Body items={rows} {virtualizer}>
				{#snippet children(row)}
					<Table.Row
						id={row.id}
						textValue={namesRows ? row.email : undefined}
						disabled={disabledKeys ? Array.from(disabledKeys).includes(row.id) : false}
					>
						<Table.Cell data-testid={`selection-cell-${row.id}`}>
							<Table.Checkbox style={checkboxStyle} data-testid={`row-checkbox-${row.id}`}>
								<Table.CheckboxIndicator style={indicatorStyle}>
									<svg aria-hidden="true" viewBox="0 0 16 16" class="h-3.5 w-3.5">
										<path
											d="M3.75 8.5 6.75 11.5 12.25 5.5"
											fill="none"
											stroke="currentColor"
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
										/>
									</svg>
								</Table.CheckboxIndicator>
							</Table.Checkbox>
						</Table.Cell>
						<Table.Cell data-testid={`email-cell-${row.id}`}>{row.email}</Table.Cell>
						<Table.Cell data-testid={`group-cell-${row.id}`}>{row.group}</Table.Cell>
					</Table.Row>
				{/snippet}
				{#snippet empty()}
					<Table.EmptyState>No users found.</Table.EmptyState>
				{/snippet}
			</Table.Body>
		{:else}
			<Table.Body>
				{#each rows as row (row.id)}
					<Table.Row
						id={row.id}
						textValue={namesRows ? row.email : undefined}
						disabled={disabledKeys ? Array.from(disabledKeys).includes(row.id) : false}
					>
						<Table.Cell data-testid={`selection-cell-${row.id}`}>
							<Table.Checkbox style={checkboxStyle} data-testid={`row-checkbox-${row.id}`}>
								<Table.CheckboxIndicator style={indicatorStyle}>
									<svg aria-hidden="true" viewBox="0 0 16 16" class="h-3.5 w-3.5">
										<path
											d="M3.75 8.5 6.75 11.5 12.25 5.5"
											fill="none"
											stroke="currentColor"
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
										/>
									</svg>
								</Table.CheckboxIndicator>
							</Table.Checkbox>
						</Table.Cell>
						<Table.Cell data-testid={`email-cell-${row.id}`}>{row.email}</Table.Cell>
						<Table.Cell data-testid={`group-cell-${row.id}`}>{row.group}</Table.Cell>
					</Table.Row>
				{/each}
				<Table.EmptyState>No users found.</Table.EmptyState>
			</Table.Body>
		{/if}

		<Table.Footer>
			<Table.Row>
				<Table.Cell />
				<Table.Cell>Total</Table.Cell>
				<Table.Cell>{rows.length} users</Table.Cell>
			</Table.Row>
		</Table.Footer>
	</Table.Root>
</div>

<output data-testid="selected-keys">{JSON.stringify([...currentSelectedKeys])}</output>
