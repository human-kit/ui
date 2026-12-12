# Kanban Column

## API reference

### Kanban.Column

Name: `Kanban.Column`  
Description: One column of the board. It is a `Sortable.Item` of the board, with `role="listitem"`, and it holds a header and a card list. It keeps the constraints of its card list.

| Prop           | Type                                            | Default     | Description                                                                              |
| -------------- | ----------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------- |
| `id`           | `SortableKey`                                   | `-`         | The id of the column: the `id` of its entry in `columns`.                                |
| `label`        | `string`                                        | `-`         | The text of the column, for its header, its list and the announcements.                  |
| `accepts`      | `SortableAccepts`                               | `undefined` | The card types that the column takes, or a function.                                     |
| `maxCards`     | `number`                                        | `undefined` | The most cards in the column. A full column takes no card.                               |
| `locked`       | `boolean`                                       | `false`     | Locks the column and its cards.                                                          |
| `children`     | `Snippet<[KanbanColumnRenderState]> \| Snippet` | `undefined` | The content. It receives `count`, `maxCards`, `full`, `locked`, `over` and `dropTarget`. |
| `class`        | `string`                                        | `undefined` | The CSS class names of the column.                                                       |
| `element`      | `HTMLDivElement \| null`                        | `null`      | A bindable reference to the column element.                                              |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`                | `-`         | The other attributes go to the column element.                                           |

It shows `data-kanban-column`, `data-column-id`, `data-full`, `data-locked`, `data-over`, `data-drop-target`, and the data attributes of a `Sortable.Item`.
