<script lang="ts">
	import { Kanban } from '../index.js';
	import type { KanbanMoveDetails } from './context.js';

	type Card = { id: string; title: string; height?: number };
	type Column = { id: string; title: string; cards: Card[] };

	type Props = {
		columns?: Column[];
		/** `stretch` makes each column as tall as the tallest, `start` as tall as its cards. */
		align?: 'start' | 'stretch';
		/** Adds `--sortable-list-shift` to the padding of a card list, as the docs say. */
		room?: boolean;
		/** The most height of a card list: it scrolls then. */
		listHeight?: number;
		boardWidth?: number;
		/** Centers the board in this height, thus a column that grows also moves it. */
		height?: number;
		dir?: 'ltr' | 'rtl';
		overlay?: boolean;
		onMove?: (details: KanbanMoveDetails) => void;
	};

	const cards = (...ids: string[]) => ids.map((id) => ({ id, title: id.toUpperCase() }));

	let {
		columns = $bindable([
			{ id: 'todo', title: 'To do', cards: cards('a', 'b', 'c') },
			{ id: 'doing', title: 'Doing', cards: cards('d') },
			{ id: 'done', title: 'Done', cards: [] }
		]),
		align = 'start',
		room = true,
		listHeight,
		boardWidth,
		height,
		dir = 'ltr',
		overlay = true,
		onMove
	}: Props = $props();
</script>

<div
	{dir}
	style="font: 14px/1 sans-serif; {height
		? `display: flex; flex-direction: column; justify-content: center; height: ${height}px`
		: ''}"
>
	<Kanban.Root bind:columns {onMove}>
		<Kanban.Board
			label="Sprint"
			data-testid="board"
			style={`display: flex; gap: 12px; padding: 0 0 16px; align-items: ${align === 'start' ? 'flex-start' : 'stretch'}; overflow-x: auto; width: ${boardWidth ? `${boardWidth}px` : 'max-content'};`}
		>
			{#each columns as column (column.id)}
				<Kanban.Column
					id={column.id}
					label={column.title}
					data-testid={`column-${column.id}`}
					style="width: 180px; flex-shrink: 0; display: flex; flex-direction: column; background: #f4f4f4; translate: var(--sortable-shift, 0px) 0;"
				>
					<Kanban.ColumnHeader data-testid={`header-${column.id}`} style="height: 32px;">
						{column.title}
					</Kanban.ColumnHeader>
					<Kanban.CardList
						data-testid={`list-${column.id}`}
						style={`display: flex; flex-direction: column; gap: 8px; box-sizing: border-box; padding: 8px; min-height: 64px;${room ? ' padding-bottom: calc(8px + max(0px, var(--sortable-list-shift, 0px)));' : ''}${listHeight ? ` max-height: ${listHeight}px; overflow-y: auto;` : ''}`}
					>
						{#each column.cards as card (card.id)}
							<Kanban.Card
								id={card.id}
								label={card.title}
								data-testid={`card-${card.id}`}
								style={`height: ${card.height ?? 40}px; flex-shrink: 0; background: #fff; translate: 0 var(--sortable-shift, 0px);`}
							>
								{card.title}
							</Kanban.Card>
						{/each}
					</Kanban.CardList>
				</Kanban.Column>
			{/each}
		</Kanban.Board>
		{#if overlay}
			<Kanban.Overlay data-testid="overlay" />
		{/if}
	</Kanban.Root>
	<output data-testid="order"
		>{JSON.stringify(
			Object.fromEntries(columns.map((column) => [column.id, column.cards.map((card) => card.id)]))
		)}</output
	>
</div>
