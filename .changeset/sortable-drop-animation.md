---
'@human-kit/ui': minor
---

Add `dropAnimation` to `Sortable.Root` and `Kanban.Root`. It slides the items from where they were shown to their new places after a drop, a cancel or a move from a menu. Give `true`, or `{ duration, easing }`. It is off by default, it animates only the items on the screen, it does nothing with `prefers-reduced-motion`, and a new drag stops it at once. The item of a move has `z-index: 1` during its slide, thus it shows over the other items, also when the keyboard moves a Kanban card to another column. The Kanban demo no longer puts a column layer under the next column. The demos no longer carry their own slide code. The type `SortableDropAnimation` is exported.
