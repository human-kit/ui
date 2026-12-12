<script lang="ts">
	import SortableHandle from '../../sortable/handle/sortable-handle.svelte';
	import type { KanbanColumnHeaderProps } from '../types.js';

	/**
	 * Kanban.ColumnHeader — the header of a column, and the handle that moves the column.
	 *
	 * It is a Sortable handle: a `role="button"` with the name "Move" and the label of the column.
	 * A finger waits for the touch delay on it, as on a card, thus a swipe on a header still
	 * scrolls the board. Put the controls of a column next to the header, not in it.
	 */
	let {
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: KanbanColumnHeaderProps = $props();
</script>

<SortableHandle
	{...restProps}
	delayTouch
	bind:element
	class={className}
	data-kanban-column-header="true"
>
	{@render children?.()}
</SortableHandle>
