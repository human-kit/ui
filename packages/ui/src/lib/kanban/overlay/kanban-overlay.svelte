<script lang="ts">
	import SortableOverlay from '../../sortable/overlay/sortable-overlay.svelte';
	import type { SortableOverlayRenderState } from '../../sortable/types.js';
	import { useKanbanRootContext } from '../root/context.js';
	import type { KanbanOverlayProps, KanbanOverlayRenderState } from '../types.js';

	/**
	 * Kanban.Overlay — a copy of the card or of the column that follows the pointer during a drag.
	 * It is a Sortable overlay, and its render state tells a card from a column.
	 */
	let { children: content, class: className = '', ...restProps }: KanbanOverlayProps = $props();

	const kanban = useKanbanRootContext('Kanban.Overlay');

	function overlayState(state: SortableOverlayRenderState): KanbanOverlayRenderState {
		const column = state.listId === kanban.boardId;
		const columnId = column ? (kanban.columnOfKey(state.itemId) ?? state.itemId) : state.listId;
		return {
			kind: column ? 'column' : 'card',
			id: column ? columnId : state.itemId,
			columnId,
			canDrop: state.canDrop
		};
	}
</script>

{#snippet copy(state: SortableOverlayRenderState)}
	{@render content?.(overlayState(state))}
{/snippet}

<!-- Without `children` the Sortable overlay holds a copy of the card or of the column. -->
<SortableOverlay
	{...restProps}
	class={className}
	data-kanban-overlay="true"
	children={content ? copy : undefined}
/>
