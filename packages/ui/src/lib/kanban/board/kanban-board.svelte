<script lang="ts">
	import SortableList from '../../sortable/list/sortable-list.svelte';
	import type { SortableItemInfo } from '../../sortable/root/context.js';
	import { useKanbanRootContext } from '../root/context.js';
	import type { KanbanBoardProps } from '../types.js';

	/**
	 * Kanban.Board — the row of columns: a horizontal Sortable list that takes only columns.
	 *
	 * A drag of a column moves it along the board. A card never lands on the board itself.
	 */
	let {
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: KanbanBoardProps = $props();

	const kanban = useKanbanRootContext('Kanban.Board');

	const acceptsColumn = (item: SortableItemInfo) => item.type === kanban.columnType;
</script>

<SortableList
	{...restProps}
	id={kanban.boardId}
	orientation="horizontal"
	accepts={acceptsColumn}
	bind:element
	class={className}
	data-kanban-board="true"
>
	{@render children?.()}
</SortableList>
