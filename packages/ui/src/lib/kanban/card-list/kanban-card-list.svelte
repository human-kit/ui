<script lang="ts">
	import SortableList from '../../sortable/list/sortable-list.svelte';
	import type { SortableItemInfo } from '../../sortable/root/context.js';
	import { useKanbanColumnContext, useKanbanRootContext } from '../root/context.js';
	import type { KanbanCardListProps } from '../types.js';

	/**
	 * Kanban.CardList — the cards of a column: a vertical Sortable list with the constraints of
	 * the column. It takes no column, and it obeys `accepts`, `maxCards` and `locked`.
	 */
	let {
		label,
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: KanbanCardListProps = $props();

	const kanban = useKanbanRootContext('Kanban.CardList');
	const column = useKanbanColumnContext('Kanban.CardList');

	// A derived keeps the same id when a read inside the getter of the column changes: a new id
	// registers the list again, and that stops a drag.
	const listId = $derived(column.id);

	function acceptsCard(item: SortableItemInfo): boolean {
		if (item.type === kanban.columnType) return false;
		const accepts = column.accepts;
		if (!accepts) return true;
		if (typeof accepts === 'function') return accepts(item);
		return item.type !== undefined && accepts.includes(item.type);
	}
</script>

<SortableList
	{...restProps}
	id={listId}
	label={label ?? column.label}
	accepts={acceptsCard}
	maxItems={column.maxCards}
	disabled={column.locked}
	bind:element
	class={className}
	data-kanban-card-list="true"
>
	{@render children?.()}
</SortableList>
