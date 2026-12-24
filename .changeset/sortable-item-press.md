---
'@human-kit/ui': patch
---

`Sortable.Item` and `Kanban.Card` have `data-pressed` while a pointer or a key presses them, as `Sortable.Handle` does. A press on a button in the item does not press the item. A press on the trigger or on the checkbox of a `Tree.Item` does not show `data-pressed` on the row.
