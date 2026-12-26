# Kanban Root

## API reference

### Kanban.Root

Name: `Kanban.Root`  
Description: Holds the columns and the drag of a board. It is a `Sortable.Root` that translates each move. A move on the board is a column move, and a move between card lists is a card move.

| Prop                | Type                                                | Default     | Description                                                             |
| ------------------- | --------------------------------------------------- | ----------- | ----------------------------------------------------------------------- |
| `id`                | `string`                                            | `undefined` | A stable id for the internal ARIA ids. Give one on a server.            |
| `columns`           | `KanbanColumnData<C>[]`                             | `[]`        | The columns, each with `id` and `cards`. Bindable.                      |
| `getCardKey`        | `(card: C) => SortableKey`                          | `card.id`   | The key of a card.                                                      |
| `controlledColumns` | `boolean`                                           | `false`     | Stops the writes into `columns`. Apply `onMove` yourself.               |
| `onMove`            | `(details: KanbanMoveDetails) => void`              | `undefined` | Called for a card move or a column move, before the document changes.   |
| `onDragStart`       | `(details: KanbanDragStartDetails) => void`         | `undefined` | Called at the pick-up of a card or of a column.                         |
| `onDragEnd`         | `(details: KanbanDragEndDetails) => void`           | `undefined` | Called at the drop or at the cancel.                                    |
| `disabled`          | `boolean`                                           | `false`     | Disables each drag.                                                     |
| `dragThreshold`     | `number`                                            | `5`         | How far a mouse or a pen moves before a drag starts.                    |
| `touchDelay`        | `number`                                            | `250`       | How long a finger waits on a card or a header before a drag starts.     |
| `autoScroll`        | `boolean`                                           | `true`      | Scrolls the board and the columns near an edge.                         |
| `haptics`           | `boolean`                                           | `false`     | Vibrates the device at a touch pick-up.                                 |
| `dropAnimation`     | `boolean \| { duration?: number; easing?: string }` | `false`     | Slides the cards and the columns after a drop, a cancel or a menu move. |
| `instructions`      | `string`                                            | `localized` | The keyboard instructions for a screen reader.                          |
| `getAnnouncement`   | `(details) => string \| null \| undefined`          | `undefined` | Makes the text of an announcement.                                      |
| `context`           | `SortableRootContext`                               | `undefined` | A bindable reference to the Sortable context.                           |
| `element`           | `HTMLDivElement \| null`                            | `null`      | A bindable reference to the root element.                               |

`onDragEnd` receives `kind`, `id`, `columnId`, `reason`, `outcome`, `move` and `dropRect`. `dropRect` is the last rect of the overlay, or of the card or the column, on the screen, before the document changes. It is null for a move without a drag.

### Context utilities

- `applyKanbanMove(columns, move, getCardKey?)` applies a move to your columns, for `controlledColumns`.
