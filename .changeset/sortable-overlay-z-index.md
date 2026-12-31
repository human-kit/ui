---
'@human-kit/ui': patch
---

pr: #401

Fix the item of a pointer drag that showed under other parts of the page. `Sortable.Overlay` and `Kanban.Overlay` now have the `z-index` of a popover. Before, a column or a row with a `z-index` covered them: in a Kanban board, the lifted card was hidden or cut at the edge of its column, and a lifted column showed behind its own place.

To change the value, set `z-index` in the `style` of the overlay. A `z-index` from a class without `!important` no longer applies.
