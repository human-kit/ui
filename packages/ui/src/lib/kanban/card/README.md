# Kanban Card

## API reference

### Kanban.Card

Name: `Kanban.Card`  
Description: One card of a column. It is a `Sortable.Item` with `role="listitem"`. Without a `Kanban.CardHandle`, the whole card starts a drag, and it is the tab stop of its list.

| Prop           | Type                                            | Default     | Description                                                      |
| -------------- | ----------------------------------------------- | ----------- | ---------------------------------------------------------------- |
| `id`           | `SortableKey`                                   | `-`         | The key of the card. Each card of the board has a different key. |
| `type`         | `string`                                        | `undefined` | The type of the card, for the `accepts` of a column.             |
| `disabled`     | `boolean`                                       | `false`     | Stops the drag of the card.                                      |
| `label`        | `string`                                        | `text`      | The text of the card, for the announcements and the menu.        |
| `children`     | `Snippet<[SortableItemRenderState]> \| Snippet` | `undefined` | The content. It receives the render state of the item.           |
| `class`        | `string`                                        | `undefined` | The CSS class names of the card.                                 |
| `element`      | `HTMLDivElement \| null`                        | `null`      | A bindable reference to the card element.                        |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`                | `-`         | The other attributes go to the card element.                     |

It shows `data-kanban-card` and the data attributes of a `Sortable.Item`.
