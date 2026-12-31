---
'@human-kit/ui': patch
---

pr: #401

Fix items of `Sortable` and `Kanban` that stayed marked after a drag. This happened with an overlay that is in the markup only during a drag, for example `{#if context?.isPointerDrag}<Sortable.Overlay />{/if}`: the dropped item kept `data-dragging`.

- A new overlay that replaces the old one during a drag keeps `data-placeholder` on the item.
- A list that the drop takes out of the page, for example an empty column, no longer cancels the drag that it ended. `onDragEnd` runs one time.
