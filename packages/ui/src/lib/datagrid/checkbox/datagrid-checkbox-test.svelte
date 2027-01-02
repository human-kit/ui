<script lang="ts">
	import { DataGrid } from '../index.js';
	import type {
		DataGridDisabledBehavior,
		DataGridKeyboardNavigation,
		DataGridSelectionBehavior,
		DataGridSelectionKey,
		DataGridSelectionMode
	} from '../root/context.svelte.js';
	import type { DataGridBodyVirtualizer } from '../types.js';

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
		selectionMode?: DataGridSelectionMode;
		keyboardNavigation?: DataGridKeyboardNavigation;
		selectionBehavior?: DataGridSelectionBehavior;
		disabledBehavior?: DataGridDisabledBehavior;
		disallowEmptySelection?: boolean;
		disabledKeys?: Iterable<DataGridSelectionKey>;
		initialSelectedKeys?: Iterable<DataGridSelectionKey>;
		useItemsMode?: boolean;
		virtualizer?: DataGridBodyVirtualizer;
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

	let currentSelectedKeys = $state<Set<DataGridSelectionKey>>(
		new Set((() => initialSelectedKeys ?? [])())
	);
</script>

<div style={useItemsMode ? `max-height:${containerHeight};overflow:auto;` : undefined}>
	<DataGrid.Root
		aria-label="Users table"
		{selectionMode}
		{keyboardNavigation}
		{selectionBehavior}
		{disabledBehavior}
		{disallowEmptySelection}
		bind:selectedKeys={currentSelectedKeys}
		{disabledKeys}
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="selection" textValue="Selection">
					<DataGrid.ColumnHeaderCell data-testid="selection-header-cell">
						<DataGrid.Checkbox style={checkboxStyle} data-testid="header-checkbox">
							<DataGrid.CheckboxIndicator style={indicatorStyle}>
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
							</DataGrid.CheckboxIndicator>
						</DataGrid.Checkbox>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="email" rowHeader textValue="Email">
					<DataGrid.ColumnHeaderCell>Email</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="group" textValue="Group">
					<DataGrid.ColumnHeaderCell>Group</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		{#if useItemsMode}
			<DataGrid.Body items={rows} {virtualizer}>
				{#snippet children(row)}
					<DataGrid.Row
						id={row.id}
						textValue={namesRows ? row.email : undefined}
						disabled={disabledKeys ? Array.from(disabledKeys).includes(row.id) : false}
					>
						<DataGrid.Cell data-testid={`selection-cell-${row.id}`}>
							<DataGrid.Checkbox style={checkboxStyle} data-testid={`row-checkbox-${row.id}`}>
								<DataGrid.CheckboxIndicator style={indicatorStyle}>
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
								</DataGrid.CheckboxIndicator>
							</DataGrid.Checkbox>
						</DataGrid.Cell>
						<DataGrid.Cell data-testid={`email-cell-${row.id}`}>{row.email}</DataGrid.Cell>
						<DataGrid.Cell data-testid={`group-cell-${row.id}`}>{row.group}</DataGrid.Cell>
					</DataGrid.Row>
				{/snippet}
				{#snippet empty()}
					<DataGrid.EmptyState>No users found.</DataGrid.EmptyState>
				{/snippet}
			</DataGrid.Body>
		{:else}
			<DataGrid.Body>
				{#each rows as row (row.id)}
					<DataGrid.Row
						id={row.id}
						textValue={namesRows ? row.email : undefined}
						disabled={disabledKeys ? Array.from(disabledKeys).includes(row.id) : false}
					>
						<DataGrid.Cell data-testid={`selection-cell-${row.id}`}>
							<DataGrid.Checkbox style={checkboxStyle} data-testid={`row-checkbox-${row.id}`}>
								<DataGrid.CheckboxIndicator style={indicatorStyle}>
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
								</DataGrid.CheckboxIndicator>
							</DataGrid.Checkbox>
						</DataGrid.Cell>
						<DataGrid.Cell data-testid={`email-cell-${row.id}`}>{row.email}</DataGrid.Cell>
						<DataGrid.Cell data-testid={`group-cell-${row.id}`}>{row.group}</DataGrid.Cell>
					</DataGrid.Row>
				{/each}
				<DataGrid.EmptyState>No users found.</DataGrid.EmptyState>
			</DataGrid.Body>
		{/if}

		<DataGrid.Footer>
			<DataGrid.Row>
				<DataGrid.Cell />
				<DataGrid.Cell>Total</DataGrid.Cell>
				<DataGrid.Cell>{rows.length} users</DataGrid.Cell>
			</DataGrid.Row>
		</DataGrid.Footer>
	</DataGrid.Root>
</div>

<output data-testid="selected-keys">{JSON.stringify([...currentSelectedKeys])}</output>
