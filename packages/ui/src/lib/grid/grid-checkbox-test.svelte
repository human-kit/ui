<script lang="ts">
	import { Grid, type CheckboxCtx, type GridProps, type Key } from './index.js';
	type Row = { id: string; email: string; group: string };
	const defaultRows: Row[] = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' },
		{ id: 'jasper', email: 'jasper@example.com', group: 'Developer' }
	];
	type Props = Pick<
		GridProps<Row>,
		| 'selectionMode'
		| 'keyboardNavigation'
		| 'selectionBehavior'
		| 'disabledBehavior'
		| 'disallowEmptySelection'
		| 'disabledKeys'
	> & {
		rows?: Row[];
		initialSelectedKeys?: Iterable<Key>;
		useItemsMode?: boolean;
		virtualizer?: { rowHeight: number; overscan?: number };
		containerHeight?: string;
	};
	let {
		rows = defaultRows,
		selectionMode = 'multiple',
		initialSelectedKeys,
		useItemsMode = false,
		virtualizer,
		containerHeight = '160px',
		...rest
	}: Props = $props();
	let selected = $state.raw<Set<Key>>(new Set((() => initialSelectedKeys ?? [])()));
</script>

{#snippet mark({ checked }: CheckboxCtx)}{#if checked}<svg
			data-checkbox-indicator
			aria-hidden="true"
			viewBox="0 0 16 16"
			width="12"><path d="M3.75 8.5 6.75 11.5 12.25 5.5" stroke="currentColor" fill="none" /></svg
		>{/if}{/snippet}
<Grid
	items={rows}
	aria-label="Users table"
	{selectionMode}
	{...rest}
	bind:selectedKeys={selected}
	renderCheckbox={mark}
	rowHeight={virtualizer?.rowHeight ?? 32}
	style={useItemsMode ? `max-height:${containerHeight}` : undefined}
	columns={[
		{
			id: 'selection',
			kind: 'selection',
			width: 48,
			headerAttributes: { 'data-testid': 'selection-header-cell' }
		},
		{ id: 'email', header: 'Email', rowHeader: true },
		{ id: 'group', header: 'Group' }
	]}
	cellAttributes={({ column, key }) => ({ 'data-testid': `${column.id}-cell-${key}` })}
	footer={[{ email: 'Total', group: `${rows.length} users` }]}
	empty="No users found."
/>
<output data-testid="selected-keys">{JSON.stringify([...selected])}</output>
