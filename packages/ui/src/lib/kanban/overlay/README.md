# Kanban Overlay

## API reference

### Kanban.Overlay

Name: `Kanban.Overlay`  
Description: A copy of the card or of the column that follows the pointer during a drag. It is a `Sortable.Overlay`, and its render state tells a card from a column.

| Prop           | Type                                  | Default     | Description                                          |
| -------------- | ------------------------------------- | ----------- | ---------------------------------------------------- |
| `children`     | `Snippet<[KanbanOverlayRenderState]>` | `undefined` | What it shows. Without it, the overlay holds a copy. |
| `class`        | `string`                              | `undefined` | The CSS class names of the overlay.                  |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`      | `-`         | The other attributes go to the overlay element.      |

Without `children`, the overlay holds a copy of the element of the card or of the column, with its size, content and scroll. The copy has `data-sortable-copy`. Use it for the look of the lifted item. The snippet receives `kind`, `id`, `columnId` and `canDrop`.

It shows `data-kanban-overlay`, `data-sortable-overlay` and `data-can-drop`. It is in the document only during a pointer drag. It has the `z-index` of a popover, thus the columns do not cover it. To change it, set the `z-index` in `style`.
