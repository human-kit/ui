<script lang="ts">
	import { Grid, type Key } from './index.js';
	type Item = {
		id: string;
		kind: string;
		label?: string;
		count?: number;
		email?: string;
		group?: string;
	};
	const defaultItems: Item[] = [
		{ id: 'group-developer', kind: 'group', label: 'Developer', count: 2 },
		{ id: 'danilo', kind: 'user', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'jasper', kind: 'user', email: 'jasper@example.com', group: 'Developer' },
		{ id: 'group-admin', kind: 'group', label: 'Admin', count: 1 },
		{ id: 'zahra', kind: 'user', email: 'zahra@example.com', group: 'Admin' }
	];
	type Props = {
		items?: Item[];
		selectionMode?: 'none' | 'single' | 'multiple';
		keyboardNavigation?: 'grid' | 'row' | 'none';
		hiddenColumns?: string[];
		declareSections?: boolean;
		virtualizer?: {
			rowHeight: number;
			overscan?: number;
			sectionRowHeight?: number | ((i: Item) => number);
		};
		onRowAction?: (id: Key) => void;
		onSectionAction?: (id: string) => void;
	};
	let {
		items = defaultItems,
		selectionMode = 'multiple',
		keyboardNavigation = 'grid',
		hiddenColumns,
		declareSections = false,
		virtualizer,
		onRowAction,
		onSectionAction
	}: Props = $props();
	let selected = $state.raw<Set<Key>>(new Set());
	let collapsed = $state.raw<string[]>([]);
	void (() => declareSections)();
</script>

{#snippet section({ row }: { row: Item })}<span>{row.label}</span>
	<span>{row.count}</span>{/snippet}
<Grid
	{items}
	aria-label="Grouped users"
	{selectionMode}
	{keyboardNavigation}
	{hiddenColumns}
	{onRowAction}
	bind:selectedKeys={selected}
	style={virtualizer ? 'max-height:200px' : undefined}
	rowHeight={virtualizer?.rowHeight ?? 32}
	sectionHeight={virtualizer?.sectionRowHeight}
	overscan={virtualizer?.overscan ?? 1}
	isSection={(i) => i.kind === 'group'}
	{section}
	onSectionAction={(key) => {
		const id = String(key);
		collapsed = collapsed.includes(id) ? collapsed.filter((c) => c !== id) : [...collapsed, id];
		onSectionAction?.(id);
	}}
	rowAttributes={(i) => ({ 'data-testid': `row-${i.id}` })}
	sectionAttributes={(i) => ({
		'data-testid': `section-${i.id}`,
		'aria-expanded': String(!collapsed.includes(i.id))
	})}
	cellAttributes={({ column, key }) => ({ 'data-testid': `${column.id}-cell-${key}` })}
	columns={[
		{ id: 'selection', kind: 'selection', width: 48 },
		{ id: 'email', header: 'Email', rowHeader: true },
		{ id: 'group', header: 'Group' }
	]}
/>
<output data-testid="selected-keys">{JSON.stringify([...selected])}</output>
<output data-testid="collapsed">{JSON.stringify(collapsed)}</output>
