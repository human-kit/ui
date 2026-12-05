<script lang="ts">
	import { DataGrid } from '../index.js';
	import type {
		DataGridKeyboardNavigation,
		DataGridSelectionKey,
		DataGridSelectionMode
	} from '../root/context.svelte.js';
	import type { DataGridBodyVirtualizer } from '../types.js';

	type GroupItem = { id: string; kind: 'group'; label: string; count: number };
	type UserItem = { id: string; kind: 'user'; email: string; group: string };
	type ListItem = GroupItem | UserItem;

	const defaultItems: ListItem[] = [
		{ id: 'group-developer', kind: 'group', label: 'Developer', count: 2 },
		{ id: 'danilo', kind: 'user', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'jasper', kind: 'user', email: 'jasper@example.com', group: 'Developer' },
		{ id: 'group-admin', kind: 'group', label: 'Admin', count: 1 },
		{ id: 'zahra', kind: 'user', email: 'zahra@example.com', group: 'Admin' }
	];

	type SectionRowTestProps = {
		items?: ListItem[];
		selectionMode?: DataGridSelectionMode;
		keyboardNavigation?: DataGridKeyboardNavigation;
		hiddenColumns?: string[];
		declareSections?: boolean;
		virtualizer?: DataGridBodyVirtualizer<ListItem>;
		onRowAction?: (id: DataGridSelectionKey) => void;
		onSectionAction?: (id: string) => void;
	};

	/** The section row's own height, as the virtualizer is told it, so the two agree. */
	function sectionStyle(item: GroupItem) {
		const height = virtualizer?.sectionRowHeight;
		if (height === undefined) return undefined;
		return `height:${typeof height === 'function' ? height(item) : height}px;`;
	}

	let {
		items = defaultItems,
		selectionMode = 'multiple',
		keyboardNavigation = 'grid',
		hiddenColumns,
		declareSections = false,
		virtualizer,
		onRowAction,
		onSectionAction
	}: SectionRowTestProps = $props();

	let selectedKeys = $state<Set<DataGridSelectionKey>>(new Set());
	let collapsed = $state<Set<string>>(new Set());

	function toggleGroup(id: string) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaced whole, never mutated after assignment.
		const next = new Set(collapsed);
		if (next.has(id)) {
			next.delete(id);
		} else {
			next.add(id);
		}
		collapsed = next;
		onSectionAction?.(id);
	}

	const isSectionItem = (item: ListItem) => item.kind === 'group';
	const checkboxStyle = 'display:inline-flex;height:20px;width:20px;border:1px solid currentColor;';
</script>

<div style={virtualizer ? 'max-height:200px;overflow:auto;' : undefined}>
	<DataGrid.Root
		aria-label="Grouped users"
		{selectionMode}
		{keyboardNavigation}
		{hiddenColumns}
		{onRowAction}
		bind:selectedKeys
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="selection" textValue="Selection">
					<DataGrid.ColumnHeaderCell>
						<DataGrid.Checkbox style={checkboxStyle} data-testid="header-checkbox" />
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

		<DataGrid.Body
			{items}
			{virtualizer}
			isSectionItem={declareSections ? isSectionItem : undefined}
		>
			{#snippet children(item)}
				{#if item.kind === 'group'}
					<DataGrid.SectionRow
						id={item.id}
						aria-expanded={!collapsed.has(item.id)}
						data-testid={`section-${item.id}`}
						style={sectionStyle(item)}
						onAction={() => toggleGroup(item.id)}
					>
						<span>{item.label}</span>
						<span>{item.count}</span>
					</DataGrid.SectionRow>
				{:else}
					<DataGrid.Row
						id={item.id}
						data-testid={`row-${item.id}`}
						style={virtualizer ? `height:${virtualizer.rowHeight}px;` : undefined}
					>
						<DataGrid.Cell>
							<DataGrid.Checkbox style={checkboxStyle} data-testid={`row-checkbox-${item.id}`} />
						</DataGrid.Cell>
						<DataGrid.Cell data-testid={`email-cell-${item.id}`}>{item.email}</DataGrid.Cell>
						<DataGrid.Cell>{item.group}</DataGrid.Cell>
					</DataGrid.Row>
				{/if}
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<output data-testid="selected-keys">{JSON.stringify([...selectedKeys])}</output>
<output data-testid="collapsed">{JSON.stringify([...collapsed])}</output>
