---
'@human-kit/ui': patch
---

Make the item of a move slide over the other items with `dropAnimation`. The item has `z-index: 1` during its slide. The Kanban demo no longer puts a column layer under the next column, and a card that the keyboard moves to another column shows over it.
