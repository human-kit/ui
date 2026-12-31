# Kanban

## Description

`Kanban` is a board of columns with cards, on `Sortable`. The user moves a card in its column or to a different column, and moves a column along the board. A mouse, a pen, a finger and the keyboard can do each move. The data is yours: the component reports each move, and it writes the move into the bound `columns`.

## Anatomy

- `Kanban.Root`
- `Kanban.Board`
- `Kanban.Column`
- `Kanban.ColumnHeader`
- `Kanban.CardList`
- `Kanban.Card`
- `Kanban.CardHandle`
- `Kanban.Overlay`
- `Kanban.MoveTargets`

```svelte
<Kanban.Root bind:columns>
	<Kanban.Board label="Tasks" class="flex gap-3 overflow-x-auto">
		{#each columns as column (column.id)}
			<Kanban.Column id={column.id} label={column.title} maxCards={column.limit}>
				<Kanban.ColumnHeader>{column.title}</Kanban.ColumnHeader>
				<Kanban.CardList>
					{#each column.cards as card (card.id)}
						<Kanban.Card id={card.id} label={card.title}>{card.title}</Kanban.Card>
					{/each}
				</Kanban.CardList>
			</Kanban.Column>
		{/each}
	</Kanban.Board>
</Kanban.Root>
```

## Usage guidelines

- Give `columns` as an array of `{ id, cards }`. Bind it, or give `controlledColumns` and apply each move with `applyKanbanMove`.
- Give one `Kanban.Column` for each column and one `Kanban.Card` for each card, in the order of your data. Each card of the board has a different key.
- Give each column a `label` and each card a `label`. The names and the announcements use them.
- Give the board `overflow-x: auto` for a board that scrolls. A drag near its edge scrolls it.
- Use `accepts`, `maxCards` and `locked` on a column. Use `type` and `disabled` on a card.
- Move the columns and the cards with `--sortable-shift`, as in `Sortable`.
- Add `--sortable-list-shift` to the padding of each card list. It is the room for a card at the end of a column.
- Add `Kanban.Overlay` for a copy of the card or of the column that follows the pointer. Without `children`, it copies the item, and `data-sortable-copy` styles the copy.
- Add `Kanban.MoveTargets` in each card for a menu with the same moves.

## Behavior

- The board is a horizontal sortable list of columns. Each card list is a vertical sortable list. One Sortable root moves both.
- The header moves the column. A finger waits for `touchDelay` on it, thus a swipe on a header scrolls the board.
- A finger can tap a button or a link in a card, also with a slow tap. Move the finger after `touchDelay` to drag the card from it.
- A card list refuses a column, and the board refuses a card. A column drag over the cards of a column goes to the board.
- A column takes a card from the top to the bottom of the board. A card under a short column, or over its header, goes to that column.
- A full column (`maxCards`) takes no card, and it shows `data-full`. A locked column cannot be dragged, its cards do not move, and it takes no card. Other columns can still move past it.
- The move of a card or of a column comes in `onMove`, with `kind`. It comes before the document changes.

## Accessibility

- The board is a `role="list"`. Each column is a `role="listitem"` with a header that is a `role="button"`, and a card list that is a `role="list"`.
- The board is one tab stop, and each card list is one more. The keyboard of `Sortable` moves the cards and the columns.
- A polite live region says each step. The texts come from `LocaleProvider`.

## API reference

- `Kanban.Root`
  - `columns?: KanbanColumnData[]`, `getCardKey?: (card) => SortableKey`, `controlledColumns?: boolean`
  - `onMove?: (details) => void`, `onDragStart?: (details) => void`, `onDragEnd?: (details) => void`
  - `onDragEnd` gives `dropRect: DOMRect | null`: the last rect of the overlay, or of the item, on the screen
  - `disabled?`, `dragThreshold?`, `touchDelay?`, `autoScroll?`, `haptics?`, `instructions?`, `getAnnouncement?`
- `Kanban.Board`
  - `label?: string`
- `Kanban.Column`
  - `id: SortableKey`, `label: string`, `accepts?`, `maxCards?: number`, `locked?: boolean`
- `Kanban.Card`
  - `id: SortableKey`, `type?: string`, `disabled?: boolean`, `label?: string`
- `applyKanbanMove(columns, move, getCardKey?)`
