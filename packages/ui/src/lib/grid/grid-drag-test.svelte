<script lang="ts">
	import { rowDragging, rowDraggingWith, rowDragGroup, rowDragHandle } from './row-drag/index.js';
	import { grouping } from './group/index.js';
	import { tree } from './tree/index.js';
	import { Grid } from './index.js';

	let { setup = 'list', locale = 'en-US' }: { setup?: string; locale?: string } = $props();
	type Task = { id: number; name: string; team: string; parent: number | null };
	const make = (id: number, name: string, team: string, parent: number | null = null): Task => ({
		id,
		name,
		team,
		parent
	});
	let tasks = $state.raw([
		make(1, 'Ada', 'red'),
		make(2, 'Bob', 'red', 1),
		make(3, 'Cid', 'blue'),
		make(4, 'Dee', 'blue')
	]);
	let other = $state.raw([make(9, 'Zed', 'red')]);
	let dropped = $state.raw<string[]>([]);
	let selected = $state.raw(new Set<string | number>());
	const board = rowDragGroup(() => tasks);
	const columns = [rowDragHandle(), { accessorKey: 'name' as const, header: 'Name', width: 120 }];
	const names = (list: Task[]) => list.map((t) => t.name).join(' ');
	Object.assign(globalThis, {
		dragTest: {
			get tasks() {
				return names(tasks);
			},
			get rows() {
				return tasks;
			},
			get other() {
				return names(other);
			},
			get dropped() {
				return dropped.join(' ');
			}
		}
	});
</script>

{#if setup === 'list'}
	<Grid
		bind:items={tasks}
		bind:selectedKeys={selected}
		selectionMode="multiple"
		{rowDragging}
		{columns}
		aria-label="Tasks"
		{locale}
		style="height:300px;width:400px"
		rowHeight={32}
	/>
{:else if setup === 'group'}
	<Grid
		bind:items={tasks}
		{rowDragging}
		{grouping}
		groupBy={['team']}
		columns={[
			rowDragHandle(),
			{ accessorKey: 'name', header: 'Name', width: 120 },
			{ accessorKey: 'team', header: 'Team', width: 120 }
		]}
		aria-label="Tasks"
		style="height:300px;width:400px"
		rowHeight={32}
	/>
{:else if setup === 'tree'}
	<Grid
		bind:items={tasks}
		{rowDragging}
		{tree}
		parentKey="parent"
		defaultExpanded={true}
		{columns}
		aria-label="Tasks"
		style="height:300px;width:400px"
		rowHeight={32}
	/>
{:else}
	<Grid
		bind:items={tasks}
		rowDragging={rowDraggingWith({ group: board })}
		{columns}
		aria-label="Tasks"
		style="height:200px;width:300px"
		rowHeight={32}
	/>
	<Grid
		bind:items={other}
		rowDragging={rowDraggingWith({ group: board })}
		{columns}
		aria-label="Done"
		style="height:200px;width:300px"
		rowHeight={32}
	/>
	<div
		data-testid="zone"
		style="height:60px;width:300px"
		{@attach board.zone({
			label: 'Trash',
			drop: (rows) => (dropped = rows.map((t) => t.name.toUpperCase()))
		})}
	>
		Trash
	</div>
{/if}
