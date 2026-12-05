<script lang="ts">
	import { DataGrid } from '../index.js';
	import type {
		DataGridContext,
		DataGridDisabledBehavior,
		DataGridKeyboardNavigation,
		DataGridSelectionBehavior,
		DataGridSelectionKey,
		DataGridSelectionMode,
		DataGridSortDescriptor
	} from './context.svelte.js';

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

	type DataGridTestProps = {
		rows?: DemoRow[];
		ariaLabel?: string;
		ariaLabelledby?: string;
		selectionMode?: DataGridSelectionMode;
		keyboardNavigation?: DataGridKeyboardNavigation;
		selectionBehavior?: DataGridSelectionBehavior;
		disabledBehavior?: DataGridDisabledBehavior;
		disallowEmptySelection?: boolean;
		hiddenColumns?: string[];
		defaultHiddenColumns?: string[];
		disabledKeys?: Iterable<DataGridSelectionKey>;
		initialSelectedKeys?: Iterable<DataGridSelectionKey>;
		initialSortDescriptor?: DataGridSortDescriptor;
		onRowAction?: (id: DataGridSelectionKey) => void;
		onSelectionChange?: (keys: Set<DataGridSelectionKey>) => void;
		onSortChange?: (descriptor: DataGridSortDescriptor | undefined) => void;
		onHiddenColumnsChange?: (columnIds: string[]) => void;
		showSelectionModeToggle?: boolean;
		showKeyboardNavigationToggle?: boolean;
		showSingleSelectionModeToggle?: boolean;
		showSortClearButton?: boolean;
		showHiddenColumnsToggle?: boolean;
		showContextHiddenColumnsButton?: boolean;
	};

	let {
		rows = defaultRows,
		ariaLabel = 'Users table',
		ariaLabelledby,
		selectionMode = $bindable<DataGridSelectionMode>('multiple'),
		keyboardNavigation = $bindable<DataGridKeyboardNavigation>('grid'),
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		disallowEmptySelection = false,
		hiddenColumns = $bindable<string[] | undefined>(),
		defaultHiddenColumns,
		disabledKeys,
		initialSelectedKeys,
		initialSortDescriptor,
		onRowAction,
		onSelectionChange,
		onSortChange,
		onHiddenColumnsChange,
		showSelectionModeToggle = false,
		showKeyboardNavigationToggle = false,
		showSingleSelectionModeToggle = false,
		showSortClearButton = false,
		showHiddenColumnsToggle = false,
		showContextHiddenColumnsButton = false
	}: DataGridTestProps = $props();

	let currentSelectedKeys = $state<Set<DataGridSelectionKey>>(
		new Set((() => initialSelectedKeys ?? [])())
	);
	let currentSortDescriptor = $state<DataGridSortDescriptor | undefined>(
		(() => initialSortDescriptor)()
	);
	let rowActionLog = $state<string[]>([]);
	let eventLog = $state<string[]>([]);
	let tableContext = $state<DataGridContext | undefined>(undefined);

	const renderedRows = $derived.by(() => {
		const nextRows = [...rows];
		const descriptor = currentSortDescriptor;
		if (!descriptor) return nextRows;
		const direction = descriptor.direction === 'ascending' ? 1 : -1;
		return nextRows.sort((a, b) => {
			const left = a[descriptor.column as keyof DemoRow];
			const right = b[descriptor.column as keyof DemoRow];
			return String(left).localeCompare(String(right)) * direction;
		});
	});

	function handleSelectionChange(keys: Set<DataGridSelectionKey>) {
		currentSelectedKeys = new Set(keys);
		eventLog = [...eventLog, `selection:${JSON.stringify([...keys])}`];
		onSelectionChange?.(new Set(keys));
	}

	function handleRowAction(id: DataGridSelectionKey) {
		rowActionLog = [...rowActionLog, String(id)];
		eventLog = [...eventLog, `action:${String(id)}`];
		onRowAction?.(id);
	}

	function handleSortChange(descriptor: DataGridSortDescriptor | undefined) {
		eventLog = [
			...eventLog,
			`sort:${descriptor ? `${descriptor.column}:${descriptor.direction}` : 'none'}`
		];
		onSortChange?.(descriptor);
	}

	function handleHiddenColumnsChange(columnIds: string[]) {
		eventLog = [...eventLog, `hidden:${JSON.stringify(columnIds)}`];
		onHiddenColumnsChange?.(columnIds);
	}
</script>

<DataGrid.Root
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	{selectionMode}
	{keyboardNavigation}
	{selectionBehavior}
	{disabledBehavior}
	{disallowEmptySelection}
	bind:hiddenColumns
	{defaultHiddenColumns}
	bind:selectedKeys={currentSelectedKeys}
	bind:sortDescriptor={currentSortDescriptor}
	{disabledKeys}
	onRowAction={handleRowAction}
	onSelectionChange={handleSelectionChange}
	onSortChange={handleSortChange}
	onHiddenColumnsChange={handleHiddenColumnsChange}
	bind:context={tableContext}
	class="datagrid-root"
>
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="email" rowHeader textValue="Email">
				<DataGrid.ColumnHeaderCell>Email</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="group" textValue="Group">
				<DataGrid.ColumnHeaderCell>
					<DataGrid.SortTrigger
						data-testid="group-sort-trigger"
						data-sort-direction-state={currentSortDescriptor?.direction ?? 'none'}
					>
						{#snippet children({ sortDirection })}
							Group
							<span data-testid="group-sort-state">{sortDirection ?? 'none'}</span>
						{/snippet}
					</DataGrid.SortTrigger>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		{#each renderedRows as row (row.id)}
			<DataGrid.Row
				id={row.id}
				disabled={disabledKeys ? Array.from(disabledKeys).includes(row.id) : false}
			>
				<DataGrid.Cell>{row.email}</DataGrid.Cell>
				<DataGrid.Cell>{row.group}</DataGrid.Cell>
			</DataGrid.Row>
		{/each}
		<DataGrid.EmptyState>No users found.</DataGrid.EmptyState>
	</DataGrid.Body>

	<DataGrid.Footer>
		<DataGrid.Row>
			<DataGrid.Cell>Total</DataGrid.Cell>
			<DataGrid.Cell>{renderedRows.length} users</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Footer>
</DataGrid.Root>

{#if showSelectionModeToggle}
	<button
		type="button"
		data-testid="set-selection-mode-none"
		onclick={() => (selectionMode = 'none')}
	>
		Selection none
	</button>
{/if}

{#if showKeyboardNavigationToggle}
	<button
		type="button"
		data-testid="set-keyboard-navigation-row"
		onclick={() => (keyboardNavigation = 'row')}
	>
		Row navigation
	</button>
	<button
		type="button"
		data-testid="set-keyboard-navigation-grid"
		onclick={() => (keyboardNavigation = 'grid')}
	>
		Grid navigation
	</button>
{/if}

{#if showSingleSelectionModeToggle}
	<button
		type="button"
		data-testid="set-selection-mode-single"
		onclick={() => (selectionMode = 'single')}
	>
		Selection single
	</button>
{/if}

{#if showSortClearButton}
	<button
		type="button"
		data-testid="clear-sort"
		onclick={() => (currentSortDescriptor = undefined)}
	>
		Clear sort
	</button>
{/if}

{#if showContextHiddenColumnsButton}
	<button
		type="button"
		data-testid="context-hide-group-column"
		onclick={() => tableContext?.setHiddenColumns(['group'])}
	>
		Hide group via context
	</button>
{/if}

{#if showHiddenColumnsToggle}
	<button type="button" data-testid="hide-group-column" onclick={() => (hiddenColumns = ['group'])}>
		Hide group
	</button>
	<button type="button" data-testid="show-all-columns" onclick={() => (hiddenColumns = [])}>
		Show all
	</button>
{/if}

<output data-testid="selected-keys">{JSON.stringify([...currentSelectedKeys])}</output>
<output data-testid="row-action-log">{JSON.stringify(rowActionLog)}</output>
<output data-testid="event-log">{JSON.stringify(eventLog)}</output>
<output data-testid="sort-descriptor"
	>{currentSortDescriptor
		? `${currentSortDescriptor.column}:${currentSortDescriptor.direction}`
		: ''}</output
>
<output data-testid="hidden-columns">{JSON.stringify(hiddenColumns ?? [])}</output>
