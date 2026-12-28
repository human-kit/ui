<script lang="ts">
	import { defineColumns, Grid } from '@human-kit/ui/grid';
	import { rowDragGroup, rowDraggingWith, rowDragHandle } from '@human-kit/ui/grid/row-drag';

	const names = ['Write the brief', 'Draw the screens', 'Review the text', 'Make the icons'];
	let todo = $state.raw(names.map((name, i) => ({ id: i + 1, name })));
	let done = $state.raw([
		{ id: 11, name: 'Choose the name' },
		{ id: 12, name: 'Talk to five users' }
	]);

	const board = rowDragGroup(() => todo);
	const columns = defineColumns(
		() => todo,
		[rowDragHandle(), { accessorKey: 'name', header: 'Task', width: '1fr', minWidth: 120 }]
	);
</script>

<div class="grid w-full min-w-0 gap-4 sm:grid-cols-2">
	<div class="min-w-0">
		<p class="max-sm:px-3 mb-1 text-sm font-medium text-neutral-900 dark:text-white">
			To do: {todo.length}
		</p>
		<Grid
			bind:items={todo}
			{columns}
			aria-label="To do"
			class="demo-grid"
			style="height: 178px"
			rowDragging={rowDraggingWith({ group: board })}
		/>
	</div>
	<div class="min-w-0">
		<p class="max-sm:px-3 mb-1 text-sm font-medium text-neutral-900 dark:text-white">
			Done: {done.length}
		</p>
		<Grid
			bind:items={done}
			{columns}
			aria-label="Done"
			class="demo-grid"
			style="height: 178px"
			rowDragging={rowDraggingWith({ group: board })}
		/>
	</div>
</div>
