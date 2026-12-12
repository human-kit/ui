# Kanban CardList

## API reference

### Kanban.CardList

Name: `Kanban.CardList`  
Description: The cards of a column. It is a vertical `Sortable.List` with `role="list"`. It takes no column, and it obeys the `accepts`, `maxCards` and `locked` of its column.

| Prop           | Type                             | Default        | Description                                  |
| -------------- | -------------------------------- | -------------- | -------------------------------------------- |
| `label`        | `string`                         | `column label` | The accessible name of the list.             |
| `children`     | `Snippet`                        | `undefined`    | The content: the cards.                      |
| `class`        | `string`                         | `undefined`    | The CSS class names of the list.             |
| `element`      | `HTMLDivElement \| null`         | `null`         | A bindable reference to the list element.    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`            | The other attributes go to the list element. |

It shows `data-kanban-card-list` and the data attributes of a `Sortable.List`, for example `data-full` and `data-drop-target`.
