---
'@human-kit/ui': patch
---

pr: #401

`Sortable` and `Kanban` now follow a list that moves during a drag, for example a centered list that the drag makes longer. Before, the target, the drop indicator and the item of the drag stayed at the places of the pick-up, thus they could be one item away from the pointer.

When a list moved since the last change of the target, the pointer first moves as far as the list did, at most one step, before the target changes again. Thus a target that moves its own list cannot go back and forth.
