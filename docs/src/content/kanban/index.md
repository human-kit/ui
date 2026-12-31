---
title: Kanban
description: An accessible Kanban board for Svelte. Move cards between columns and reorder the columns with a mouse, a finger or the keyboard, with WIP limits, locked columns and a move menu.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Board from './demos/board.svelte';
	import boardSource from './demos/board.svelte?highlight';
	import Minimal from './demos/minimal.svelte';
	import minimalSource from './demos/minimal.svelte?highlight';
	import api from './api.json';
</script>

# Kanban

`Kanban` is a board of columns with cards. The user moves a card in its column or to a different column, and moves a column along the board. A mouse, a pen, a finger and the keyboard can do each move. Each card also has a menu with the same moves, for users who cannot drag.

<Demo source={boardSource}><Board /></Demo>

## Anatomy

`Kanban` is a thin layer on [Sortable](/docs/sortable). The board is a horizontal sortable list of columns, and each column holds a vertical sortable list of cards. One Sortable root moves both, thus the drag, the keyboard, the announcements and the styles are the same as in `Sortable`.

```svelte
<script>
	import { Kanban } from '@human-kit/ui';

	let columns = $state([
		{ id: 'todo', title: 'To do', cards: [{ id: 'a', title: 'Write the brief' }] },
		{ id: 'done', title: 'Done', cards: [] }
	]);
</script>

<Kanban.Root bind:columns>
	<Kanban.Board label="Tasks" class="flex gap-3 overflow-x-auto">
		{#each columns as column (column.id)}
			<Kanban.Column id={column.id} label={column.title}>
				<Kanban.ColumnHeader>{column.title}</Kanban.ColumnHeader>
				<Kanban.CardList>
					{#each column.cards as card (card.id)}
						<Kanban.Card id={card.id} label={card.title}>{card.title}</Kanban.Card>
					{/each}
				</Kanban.CardList>
			</Kanban.Column>
		{/each}
	</Kanban.Board>
	<!-- a copy of the card or of the column follows the pointer -->
	<Kanban.Overlay />
</Kanban.Root>
```

- `Kanban.Root` holds the data and the drag.
- `Kanban.Board` is the row of columns.
- `Kanban.Column` is one column, and `Kanban.ColumnHeader` is the handle that moves it.
- `Kanban.CardList` holds the cards of a column, and `Kanban.Card` is one card.
- `Kanban.CardHandle`, `Kanban.Overlay` and `Kanban.MoveTargets` are optional.

<Demo source={minimalSource}><Minimal /></Demo>

## Data

The data is yours. `columns` is an array of columns, and each column has an `id` and a `cards` array. Other fields are yours, for example a title or a limit.

```ts
type Column = { id: string | number; cards: Card[] };
```

Give one `Kanban.Column` for each column and one `Kanban.Card` for each card, in the order of your data. Each card of the board has a different key. The default key is the `id` field of the card. Give `getCardKey` for a different key.

Bind `columns`, and the component writes each move into it. A move makes a new array with new columns for the changed columns. A column that the move does not touch stays the same object.

For a state that you hold yourself, give `controlledColumns`. The component then writes nothing, and it reports the move in `onMove`. `applyKanbanMove` applies a move to your columns:

```svelte
<script>
	import { Kanban, applyKanbanMove } from '@human-kit/ui';

	let columns = $state([]);
</script>

<Kanban.Root
	{columns}
	controlledColumns
	onMove={(move) => (columns = applyKanbanMove(columns, move))}
>
	<!-- the board -->
</Kanban.Root>
```

`onMove` receives the move, and `kind` tells a card from a column:

- A card move has `kind: 'card'`, the `cardId`, and `from` and `to` with a `columnId` and an `index`.
- A column move has `kind: 'column'`, the `columnId`, and `from` and `to` with an `index`.
- `reason` is `pointer`, `keyboard` or `menu`.

`onMove` comes before the document changes. `onDragStart` runs at the pick-up, and `onDragEnd` runs at the drop or at the cancel. They receive `kind`, the `id` of the card or of the column, and its `columnId`. `onDragEnd` also receives the `outcome`, the `move` and the `dropRect`: the last rect of the overlay or of the item on the screen.

## Columns

The header of a column moves the column. It is a handle: a `role="button"` with the name "Move" and the label of the column. Put the controls of a column next to the header, not in it.

A finger must stay on a header for the touch delay before a drag starts, as on a card. Thus a swipe on a header still scrolls the board. During a column drag, the other columns carry `--sortable-shift`. Move them with `translate` on the horizontal axis.

A drag of a column goes over the cards of the other columns. A card list refuses a column, and the board under it takes the column.

## Constraints

- `accepts` on a column is an array of card types, or a function. The `type` of a card gives its type. A column always takes its own cards back.
- `maxCards` is the most cards in a column: a limit of the work in progress. A full column takes no card from a different column. It shows `data-full`, and its render state has `full`.
- `locked` locks a column. The user cannot drag the column, and cannot move it with the keyboard. Its cards do not move, and it takes no card. Other columns can still move past it. The position of a locked column in the list can change when another column goes from one side of it to the other. It shows `data-locked`, and its header has `aria-disabled`.
- `disabled` on a card stops its drag. `disabled` on the root stops each drag.

During a card drag, the column that the card covers most shows `data-over`. It also shows `data-drop-target` when it takes the card. A drop on a column that refuses the card cancels the drag.

A column takes the card from the top to the bottom of the board. A card under a short column, or over its header, goes to that column. A card goes to the end of a column also when the pointer is past the middle of the last card. Add `--sortable-list-shift` to the padding of each card list: it is the room for the card at the end.

The render state of a column has `count`, `maxCards`, `full`, `locked`, `over` and `dropTarget`. Use it to show a count, for example "2 / 3".

## Move without a drag

Put `Kanban.MoveTargets` in a card for a menu with the moves of the card. The moves are up, down, to the top, to the bottom, and to each other column that takes the card. A full column is in the menu, with `disabled`. A choice moves the card as a drop does, with the reason `menu`, and the card keeps the focus.

```svelte
<Kanban.Card id={card.id} label={card.title}>
	{card.title}
	<Kanban.MoveTargets>
		{#snippet children({ targets, triggerLabel })}
			<Menu.Root>
				<Menu.Trigger aria-label={triggerLabel}>…</Menu.Trigger>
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
</Kanban.Card>
```

`Kanban.MoveTargets` is `Sortable.MoveTargets`. In a column, outside a card, it gives the moves of the column: left, right, to the start and to the end. See [Move without a drag](/docs/sortable#move-without-a-drag) on the Sortable page.

## Pointer, touch and scroll

- A mouse or a pen must move 5 pixels before a drag starts (`dragThreshold`).
- A finger must stay on a card or a header for 250 ms before a drag starts (`touchDelay`). A swipe before that time scrolls the board or the page.
- A `Kanban.CardHandle` starts a drag at once, also with a finger. Use it for a card with its own controls.
- Give the board `overflow-x: auto` for a board that scrolls. Near an edge of the board, a drag scrolls the board. Near an edge of a column that scrolls, the drag scrolls the column. Then the window scrolls (`autoScroll`).
- `Escape` cancels a pointer drag. A release outside the columns also cancels it. A cancelled drag ends in no click.

## Style

`Kanban` sets no style and no motion. The data attributes and the CSS variables of `Sortable` work on its parts:

- The root shows `data-dragging` during a drag.
- The board, each column, each card list and each card show `data-kanban-board`, `data-kanban-column`, `data-kanban-card-list` and `data-kanban-card`.
- A column shows `data-column-id`, `data-full`, `data-locked`, `data-over` and `data-drop-target`. It also shows the attributes of a sortable item, for example `data-dragging` and `data-shifted`.
- A card list shows the attributes of a sortable list: `data-over`, `data-drop-target`, `data-empty` and `data-full`.
- During a drag, a column or a card carries `--sortable-shift`, and the dragged one carries `--sortable-drag-x` and `--sortable-drag-y`.
- A card list that takes a card carries `--sortable-list-shift`. Add it to its padding to make room for the card.

A `translate` on a column makes a layer, and the cards of a column stay under the next column. Thus a card that moves to another column goes under it. Make the layer only for a column with a shift: `data-shifted:translate-x-(--sortable-shift)`. Also raise the column of a card that the keyboard moves: `has-[[data-kanban-card][data-dragging=true]]:z-10`. The demos on this page do both.

A board that scrolls cuts a card that moves out of it, also with a `z-index` on the card. Use `Kanban.Overlay` in such a board: the copy is `position: fixed` with the `z-index` of a popover. It shows over the columns, and the board does not cut it. Set the `z-index` in the `style` of the overlay to change it.

Without `children`, the overlay holds a copy of the card or of the column. The copy has the size and the content of the original. The copy has `data-sortable-copy`: style the lifted item with it, for example `data-sortable-copy:shadow-xl`. Give `children` only for a different view.

Give `dropAnimation` to the root. It slides the cards and the columns to their new place after a drop, a cancel or a menu move. It is off by default, it takes `true` or `{ duration, easing }`, and it does nothing when `prefers-reduced-motion: reduce` matches. The demo on this page uses it. Give the transitions `motion-reduce:transition-none` for the same reason.

## Keyboard

The board is one tab stop: the header of a column. Each card list is one more tab stop.

| Key                     | Action                                                                     |
| ----------------------- | -------------------------------------------------------------------------- |
| `Tab`                   | Moves the focus to the next card list, or to the board.                    |
| `↓` `↑` (on a card)     | Moves the focus to the next or the previous card.                          |
| `→` `←` (on a header)   | Moves the focus to the next or the previous column.                        |
| `Space` `Enter`         | Picks up the card or the column with the focus.                            |
| `↓` `↑` (card up)       | With a card picked up: moves the target one position.                      |
| `→` `←` (card up)       | With a card picked up: moves the target to the next or the previous column. |
| `→` `←` (column up)     | With a column picked up: moves the target one position.                    |
| `Home` `End`            | With an item picked up: moves the target to the start or the end.          |
| `Space` `Enter`         | With an item picked up: drops it at the target.                            |
| `Escape`                | Cancels the drag.                                                          |

The arrows skip a column that refuses the card, for example a full column. After the drop the card keeps the focus, also in a different column.

## Accessibility

- The board is a `role="list"` with the name from `label`. Each column is a `role="listitem"`, and each card list is a `role="list"` with the label of its column.
- The header of a column is a `role="button"` with the name "Move" and the label of the column. A card without a handle is the tab stop of its list, with `aria-roledescription="sortable item"`.
- A polite live region says the pick-up, each new position, the drop and the cancel. For example: "Bravo dropped. Position 2 of 2 in Done."
- Give each card a `label`. The announcements, the handle and the move menu use it.
- `Kanban.MoveTargets` gives a second way to move a card, for a screen reader in browse mode and for users who cannot drag.
- The texts come from `LocaleProvider`.

## API reference

<ApiReference api={api} />
