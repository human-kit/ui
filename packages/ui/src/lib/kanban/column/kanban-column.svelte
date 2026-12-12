<script lang="ts">
	import type { Snippet } from 'svelte';
	import SortableItem from '../../sortable/item/sortable-item.svelte';
	import { useSortableRootContext } from '../../sortable/root/context.js';
	import type { SortableItemRenderState } from '../../sortable/types.js';
	import {
		setKanbanColumnContext,
		useKanbanRootContext,
		type KanbanColumnContext
	} from '../root/context.js';
	import type { KanbanColumnProps, KanbanColumnRenderState } from '../types.js';

	/**
	 * Kanban.Column — one column: an item of the board that holds a header and a card list.
	 *
	 * The column is a Sortable item of the board. Its `Kanban.ColumnHeader` is the handle that
	 * moves it, and its `Kanban.CardList` holds the cards. The column keeps its constraints for
	 * the card list, and it shows the state of its cards in data attributes.
	 */
	let {
		id,
		label,
		accepts,
		maxCards,
		locked = false,
		children: content,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: KanbanColumnProps = $props();

	const kanban = useKanbanRootContext('Kanban.Column');
	const sortable = useSortableRootContext('Kanban.Column');

	const columnContext: KanbanColumnContext = {
		get id() {
			return id;
		},
		get label() {
			return label;
		},
		get accepts() {
			return accepts;
		},
		get maxCards() {
			return maxCards;
		},
		get locked() {
			return locked;
		}
	};

	setKanbanColumnContext(columnContext);

	// A derived keeps the same key when a read inside the getter of `id` changes: a new key would
	// register the item again.
	const itemId = $derived(kanban.columnKey(id));
	const count = $derived(kanban.cardCount(id));
	const full = $derived(maxCards !== undefined && count >= maxCards);
	const drag = $derived(sortable.drag);
	const over = $derived(drag !== null && drag.overListId === id);
	const dropTarget = $derived(drag !== null && drag.target?.listId === id);

	function columnState(state: SortableItemRenderState): KanbanColumnRenderState {
		return { ...state, count, maxCards, full, locked, over, dropTarget };
	}
</script>

<SortableItem
	{...restProps}
	id={itemId}
	type={kanban.columnType}
	{label}
	disabled={locked}
	bind:element
	class={className}
	data-kanban-column="true"
	data-column-id={String(id)}
	data-full={full || undefined}
	data-locked={locked || undefined}
	data-over={over || undefined}
	data-drop-target={dropTarget || undefined}
>
	{#snippet children(state: SortableItemRenderState)}
		{@render (content as Snippet<[KanbanColumnRenderState]> | undefined)?.(columnState(state))}
	{/snippet}
</SortableItem>
