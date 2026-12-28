<script lang="ts">
	import { Grid, gridFor, type Key, type SortDescriptor } from './index.js';
	type DemoRow = { id: string; email: string; group: string };
	const defaultRows: DemoRow[] = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' },
		{ id: 'jasper', email: 'jasper@example.com', group: 'Developer' }
	];
	type Props = {
		rows?: DemoRow[];
		ariaLabel?: string;
		ariaLabelledby?: string;
		selectionMode?: 'none' | 'single' | 'multiple';
		keyboardNavigation?: 'grid' | 'row' | 'none';
		selectionBehavior?: 'toggle' | 'replace' | 'checkbox';
		disabledBehavior?: 'all' | 'selection';
		disallowEmptySelection?: boolean;
		hiddenColumns?: string[];
		defaultHiddenColumns?: string[];
		disabledKeys?: Iterable<Key>;
		initialSelectedKeys?: Iterable<Key>;
		initialSortDescriptor?: SortDescriptor;
		onRowAction?: (id: Key) => void;
		onSelectionChange?: (keys: Set<Key>) => void;
		onSortChange?: (d: SortDescriptor | undefined) => void;
		onHiddenColumnsChange?: (ids: string[]) => void;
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
		selectionMode = $bindable('multiple'),
		keyboardNavigation = $bindable('grid'),
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		disallowEmptySelection = false,
		hiddenColumns = $bindable(),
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
	}: Props = $props();
	let selected = $state.raw<Set<Key>>(new Set((() => initialSelectedKeys ?? [])()));
	let sort = $state<SortDescriptor | undefined>((() => initialSortDescriptor)());
	let actions = $state<string[]>([]);
	let events = $state<string[]>([]);
	const grid = gridFor(() => rows);
</script>

{#snippet group({ sort }: { sort?: string })}Group <span data-testid="group-sort-state"
		>{sort ?? 'none'}</span
	>{/snippet}
{#snippet empty()}No users found.{/snippet}
<Grid
	{grid}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	{selectionMode}
	{keyboardNavigation}
	{selectionBehavior}
	{disabledBehavior}
	{disallowEmptySelection}
	bind:hiddenColumns
	{defaultHiddenColumns}
	bind:selectedKeys={selected}
	bind:sortDescriptor={sort}
	{disabledKeys}
	{empty}
	columns={[
		{ id: 'email', header: 'Email', rowHeader: true },
		{ id: 'group', textValue: 'Group', sortable: true, renderHeader: group }
	]}
	footer={[{ email: 'Total', group: `${rows.length} users` }]}
	onRowAction={(id) => {
		actions = [...actions, String(id)];
		events = [...events, `action:${id}`];
		onRowAction?.(id);
	}}
	onSelectionChange={(keys) => {
		events = [...events, `selection:${JSON.stringify([...keys])}`];
		onSelectionChange?.(new Set(keys));
	}}
	onSortChange={(d) => {
		events = [...events, `sort:${d ? `${d.column}:${d.direction}` : 'none'}`];
		onSortChange?.(d);
	}}
	onHiddenColumnsChange={(ids) => {
		events = [...events, `hidden:${JSON.stringify(ids)}`];
		onHiddenColumnsChange?.(ids);
	}}
/>
{#if showSelectionModeToggle}<button
		type="button"
		data-testid="set-selection-mode-none"
		onclick={() => (selectionMode = 'none')}>Selection none</button
	>{/if}
{#if showKeyboardNavigationToggle}
	<button
		type="button"
		data-testid="set-keyboard-navigation-row"
		onclick={() => (keyboardNavigation = 'row')}>Row navigation</button
	>
	<button
		type="button"
		data-testid="set-keyboard-navigation-grid"
		onclick={() => (keyboardNavigation = 'grid')}>Grid navigation</button
	>
{/if}
{#if showSingleSelectionModeToggle}<button
		type="button"
		data-testid="set-selection-mode-single"
		onclick={() => (selectionMode = 'single')}>Selection single</button
	>{/if}
{#if showSortClearButton}<button
		type="button"
		data-testid="clear-sort"
		onclick={() => (sort = undefined)}>Clear sort</button
	>{/if}
{#if showContextHiddenColumnsButton}<button
		type="button"
		data-testid="context-hide-group-column"
		onclick={() => grid.setHiddenColumns(['group'])}>Hide group</button
	>{/if}
{#if showHiddenColumnsToggle}
	<button type="button" data-testid="hide-group-column" onclick={() => (hiddenColumns = ['group'])}
		>Hide group</button
	>
	<button type="button" data-testid="show-all-columns" onclick={() => (hiddenColumns = [])}
		>Show all</button
	>
{/if}
<output data-testid="selected-keys">{JSON.stringify([...selected])}</output>
<output data-testid="row-action-log">{JSON.stringify(actions)}</output>
<output data-testid="event-log">{JSON.stringify(events)}</output>
<output data-testid="sort-descriptor">{sort ? `${sort.column}:${sort.direction}` : ''}</output>
<output data-testid="hidden-columns">{JSON.stringify(hiddenColumns ?? [])}</output>
