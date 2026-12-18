---
'@human-kit/ui': minor
---

Sortable and Kanban: `onDragEnd` gives `dropRect`, the last rect of the overlay, or of the item without an overlay, on the screen. The root reads it before the overlay goes, thus a settle animation starts there. A cancel gives it too, and a move without a drag gives null. At the pick-up, Sortable now measures each item at its place in the layout. The `transform` of the item itself does not change the target any more, for example a settle animation that still runs.
