<script lang="ts">
	import { Menu } from '../../menu/index.js';
	import type { SortableAccepts, SortableRootContext } from '../../sortable/root/context.js';
	import type { SortableDropAnimation } from '../../sortable/types.js';
	import { Kanban } from '../index.js';
	import type {
		KanbanColumnData,
		KanbanDragEndDetails,
		KanbanDragStartDetails,
		KanbanMoveDetails
	} from './context.js';

	type Card = { id: string; title: string; type?: string; disabled?: boolean };
	type Column = KanbanColumnData<Card> & {
		title: string;
		maxCards?: number;
		locked?: boolean;
		accepts?: SortableAccepts;
	};

	type Props = {
		columns?: Column[];
		controlledColumns?: boolean;
		withOverlay?: boolean;
		/** Gives each column a `z-index`, as the styles of an application can. */
		columnZIndex?: number;
		/** Puts the overlay in the markup only during a pointer drag. */
		overlayOnlyInDrag?: boolean;
		withHandles?: boolean;
		withMenus?: boolean;
		withHeaders?: boolean;
		/** The width of the board, for a board that scrolls. */
		boardWidth?: number;
		disabled?: boolean;
		touchDelay?: number;
		dropAnimation?: SortableDropAnimation;
		onMove?: (details: KanbanMoveDetails) => void;
		onDragStart?: (details: KanbanDragStartDetails) => void;
		onDragEnd?: (details: KanbanDragEndDetails) => void;
		onContext?: (context: SortableRootContext) => void;
	};

	let {
		columns = $bindable([
			{
				id: 'todo',
				title: 'To do',
				cards: [
					{ id: 'a', title: 'Alpha' },
					{ id: 'b', title: 'Bravo' },
					{ id: 'c', title: 'Charlie' }
				]
			},
			{ id: 'doing', title: 'Doing', maxCards: 2, cards: [{ id: 'd', title: 'Delta' }] },
			{ id: 'done', title: 'Done', cards: [{ id: 'e', title: 'Echo' }] }
		]),
		controlledColumns = false,
		withOverlay = false,
		overlayOnlyInDrag = false,
		columnZIndex,
		withHandles = false,
		withMenus = false,
		withHeaders = true,
		boardWidth,
		disabled = false,
		touchDelay,
		dropAnimation,
		onMove,
		onDragStart,
		onDragEnd,
		onContext
	}: Props = $props();

	let context: SortableRootContext | undefined = $state();

	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

<div style="font: 14px/1 sans-serif;">
	<Kanban.Root
		bind:columns
		bind:context
		{controlledColumns}
		{disabled}
		{touchDelay}
		{dropAnimation}
		{onMove}
		{onDragStart}
		{onDragEnd}
		data-testid="root"
	>
		<Kanban.Board
			label="Sprint"
			data-testid="board"
			style={`display: flex; gap: 16px; padding: 8px; align-items: flex-start;${boardWidth ? ` width: ${boardWidth}px; overflow-x: auto;` : ' width: max-content;'}`}
		>
			{#each columns as column (column.id)}
				<Kanban.Column
					id={column.id}
					label={column.title}
					maxCards={column.maxCards}
					locked={column.locked}
					accepts={column.accepts}
					data-testid={`column-${column.id}`}
					style="width: 180px; flex-shrink: 0; display: flex; flex-direction: column; gap: 8px; background: #f4f4f4; translate: var(--sortable-shift, 0px) 0;{columnZIndex
						? ` z-index: ${columnZIndex};`
						: ''}"
				>
					{#snippet children({ count, full })}
						{#if withHeaders}
							<Kanban.ColumnHeader data-testid={`header-${column.id}`} style="padding: 8px;">
								<span>{column.title}</span>
								<span data-testid={`count-${column.id}`}>
									{count}{column.maxCards ? `/${column.maxCards}` : ''}{full ? ' full' : ''}
								</span>
							</Kanban.ColumnHeader>
						{/if}
						<Kanban.CardList
							data-testid={`list-${column.id}`}
							style="display: flex; flex-direction: column; gap: 8px; padding: 8px; min-height: 80px;"
						>
							{#each column.cards as card (card.id)}
								<Kanban.Card
									id={card.id}
									type={card.type}
									disabled={card.disabled}
									label={card.title}
									data-testid={`card-${card.id}`}
									style="height: 40px; display: flex; align-items: center; gap: 4px; background: #fff; translate: 0 var(--sortable-shift, 0px);"
								>
									{#if withHandles}
										<Kanban.CardHandle data-testid={`handle-${card.id}`}>::</Kanban.CardHandle>
									{/if}
									<span>{card.title}</span>
									{#if withMenus}
										<Kanban.MoveTargets>
											{#snippet children({ targets, triggerLabel })}
												<Menu.Root>
													<Menu.Trigger
														aria-label={triggerLabel}
														data-testid={`trigger-${card.id}`}
													>
														...
													</Menu.Trigger>
													<Menu.Content>
														{#each targets as target (target.key)}
															<Menu.Item disabled={target.disabled} onAction={target.move}>
																{target.label}
															</Menu.Item>
														{/each}
													</Menu.Content>
												</Menu.Root>
											{/snippet}
										</Kanban.MoveTargets>
									{/if}
								</Kanban.Card>
							{/each}
						</Kanban.CardList>
					{/snippet}
				</Kanban.Column>
			{/each}
		</Kanban.Board>
		{#if withOverlay && (!overlayOnlyInDrag || context?.isPointerDrag)}
			<Kanban.Overlay data-testid="overlay">
				{#snippet children({ kind, id, columnId, canDrop })}
					<span data-testid="overlay-content" data-can-drop={canDrop}>{kind}:{id}:{columnId}</span>
				{/snippet}
			</Kanban.Overlay>
		{/if}
	</Kanban.Root>
	<output data-testid="order">
		{JSON.stringify(
			Object.fromEntries(columns.map((column) => [column.id, column.cards.map((card) => card.id)]))
		)}
	</output>
	<output data-testid="columns">{JSON.stringify(columns.map((column) => column.id))}</output>
</div>
