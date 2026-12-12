# Kanban ColumnHeader

## API reference

### Kanban.ColumnHeader

Name: `Kanban.ColumnHeader`  
Description: The header of a column, and the handle that moves it. It is a `Sortable.Handle` with `role="button"` and `delayTouch`: a finger waits for the touch delay, thus a swipe on it scrolls the board.

| Prop           | Type                             | Default     | Description                                                      |
| -------------- | -------------------------------- | ----------- | ---------------------------------------------------------------- |
| `aria-label`   | `string`                         | `localized` | The accessible name. The default is "Move" and the column label. |
| `children`     | `Snippet`                        | `undefined` | The content, for example the title and the count of cards.       |
| `class`        | `string`                         | `undefined` | The CSS class names of the header.                               |
| `element`      | `HTMLDivElement \| null`         | `null`      | A bindable reference to the header element.                      |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the header element.                   |

Put the controls of a column next to the header, not in it: a button cannot hold a button. It shows `data-kanban-column-header` and the data attributes of a `Sortable.Handle`.
