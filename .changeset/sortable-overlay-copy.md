---
'@human-kit/ui': patch
---

pr: #401

`Sortable.Overlay` and `Kanban.Overlay` without `children` now hold a copy of the element of the item: the same markup, classes, content and scroll, thus the same size. Before, they showed an empty box. The copy has `data-sortable-copy` for the look of the lifted item. The copy that a person writes by hand in `children` does not change.

This fixes a column of a Kanban board that looked as if its height changed when a finger lifted it: the demos drew a second version of the column, with other paddings and without its buttons.
