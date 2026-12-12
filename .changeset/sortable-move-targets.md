---
'@human-kit/ui': minor
---

Add `Sortable.MoveTargets`, a second way to move an item without a drag. It gives the places that an item can move to: one step back and forward, the two ends of its list, and each other list that takes the item. Each place has a label in the locale, a `disabled` state and a `move` function. Show the places in a `Menu`, with buttons or in a select. A choice moves the item as a drop does, with the new reason `menu`. The live region says "moved", and the item takes the focus after the move. `getSortableMoveTargets` gives the same places from the root context. A call of `moveItem` on the context now also calls `onDragEnd`, as a drop does, and the context has `moveCount`.
