# Kanban Overlay

## API reference

### Kanban.Overlay

Name: `Kanban.Overlay`  
Description: A copy of the card or of the column that follows the pointer during a drag. It is a `Sortable.Overlay`, and its render state tells a card from a column.

| Prop           | Type                                  | Default     | Description                                                   |
| -------------- | ------------------------------------- | ----------- | ------------------------------------------------------------- |
| `children`     | `Snippet<[KanbanOverlayRenderState]>` | `undefined` | The copy. It receives `kind`, `id`, `columnId` and `canDrop`. |
| `class`        | `string`                              | `undefined` | The CSS class names of the overlay.                           |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`      | `-`         | The other attributes go to the overlay element.               |

It shows `data-kanban-overlay`, `data-sortable-overlay` and `data-can-drop`. It is in the document only during a pointer drag. It has the `z-index` of a popover, thus the columns do not cover it. To change it, set the `z-index` in `style`.
