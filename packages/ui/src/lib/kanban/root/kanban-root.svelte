<script lang="ts" generics="C">
	import { untrack } from 'svelte';
	import SortableRoot from '../../sortable/root/sortable-root.svelte';
	import type {
		SortableDragEndDetails,
		SortableDragStartDetails,
		SortableKey,
		SortableMoveDetails
	} from '../../sortable/root/context.js';
	import type { KanbanRootProps } from '../types.js';
	import {
		setKanbanRootContext,
		type KanbanDragStartDetails,
		type KanbanMoveDetails,
		type KanbanRootContext
	} from './context.js';
	import { applyKanbanMove } from './kanban-utils.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Kanban.Root — a board of columns with cards, on one Sortable root.
	 *
	 * The board is a horizontal list of columns, and each column holds a vertical list of cards.
	 * The Sortable root moves both. This part only translates its moves: a move in the board is a
	 * column move, and a move between card lists is a card move. It writes each move into the
	 * bound `columns`, and it reports it in `onMove`.
	 */
	const generatedId = $props.id();

	let {
		id: idProp,
		columns: columnsProp = $bindable([]),
		getCardKey,
		controlledColumns = false,
		onMove,
		onDragStart,
		onDragEnd,
		disabled = false,
		dragThreshold,
		touchDelay,
		autoScroll,
		haptics,
		dropAnimation,
		instructions,
		getAnnouncement,
		children,
		class: className = '',
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: KanbanRootProps<C> = $props();

	const keptColumns = keptProp(
		() => [restProps.valueOf(), restProps],
		'columns',
		() => columnsProp,
		(next) => (columnsProp = next)
	);

	const instanceId = untrack(() => idProp) ?? generatedId;
	const boardId = `kanban-${instanceId}-board`;
	const columnType = 'kanban-column';

	function columnKey(columnId: SortableKey): string {
		return `${boardId}:${String(columnId)}`;
	}

	function columnOfKey(key: SortableKey): SortableKey | undefined {
		return keptColumns.value.find((column) => columnKey(column.id) === key)?.id;
	}

	function toKanbanMove(move: SortableMoveDetails): KanbanMoveDetails | null {
		const { from, to, reason, event } = move;
		if (from.listId === boardId) {
			const columnId = columnOfKey(move.itemId);
			if (columnId === undefined) return null;
			return {
				kind: 'column',
				columnId,
				from: { index: from.index },
				to: { index: to.index },
				reason,
				event
			};
		}
		return {
			kind: 'card',
			cardId: move.itemId,
			from: { columnId: from.listId, index: from.index },
			to: { columnId: to.listId, index: to.index },
			reason,
			event
		};
	}

	function toKanbanStart(
		details: SortableDragStartDetails | SortableDragEndDetails
	): KanbanDragStartDetails {
		const column = details.from.listId === boardId;
		const columnId = column ? (columnOfKey(details.itemId) ?? details.itemId) : details.from.listId;
		return {
			kind: column ? 'column' : 'card',
			id: column ? columnId : details.itemId,
			columnId,
			reason: details.reason,
			event: details.event
		};
	}

	function handleMove(move: SortableMoveDetails) {
		const details = toKanbanMove(move);
		if (!details) return;
		// `onMove` comes first: the document still shows the old order.
		onMove?.(details);
		if (!controlledColumns)
			keptColumns.value = applyKanbanMove(keptColumns.value, details, getCardKey);
	}

	function handleDragEnd(details: SortableDragEndDetails) {
		if (!onDragEnd) return;
		const move = details.to ? toKanbanMove({ ...details, to: details.to }) : null;
		onDragEnd({
			...toKanbanStart(details),
			outcome: details.outcome,
			move,
			dropRect: details.dropRect
		});
	}

	const kanbanContext: KanbanRootContext = {
		boardId,
		columnType,
		columnKey,
		columnOfKey,
		cardCount(columnId) {
			return keptColumns.value.find((column) => column.id === columnId)?.cards.length ?? 0;
		}
	};

	setKanbanRootContext(kanbanContext);
</script>

<SortableRoot
	{...restProps}
	id={idProp === undefined ? undefined : `${idProp}-sortable`}
	bind:element
	bind:context
	class={className}
	controlledItems
	{disabled}
	{dragThreshold}
	{touchDelay}
	{autoScroll}
	{haptics}
	{dropAnimation}
	{instructions}
	{getAnnouncement}
	onMove={handleMove}
	onDragStart={onDragStart && ((details) => onDragStart(toKanbanStart(details)))}
	onDragEnd={handleDragEnd}
	data-kanban-root="true"
>
	{@render children?.()}
</SortableRoot>
