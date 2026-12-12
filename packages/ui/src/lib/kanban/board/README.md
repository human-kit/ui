# Kanban Board

## API reference

### Kanban.Board

Name: `Kanban.Board`  
Description: The row of columns. It is a horizontal `Sortable.List` with `role="list"`, and it takes only columns.

| Prop              | Type                             | Default     | Description                                                            |
| ----------------- | -------------------------------- | ----------- | ---------------------------------------------------------------------- |
| `label`           | `string`                         | `undefined` | The accessible name, and the name in the announcements of a column.    |
| `aria-label`      | `string`                         | `undefined` | The accessible name, when you give no `label`.                         |
| `aria-labelledby` | `string`                         | `undefined` | The id of the element that gives the board its name.                   |
| `children`        | `Snippet`                        | `undefined` | The content: the columns.                                              |
| `class`           | `string`                         | `undefined` | The CSS class names. Give `overflow-x: auto` for a board that scrolls. |
| `element`         | `HTMLDivElement \| null`         | `null`      | A bindable reference to the board element.                             |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the board element.                          |

It shows `data-kanban-board` and the data attributes of a `Sortable.List`.
