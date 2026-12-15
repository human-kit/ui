---
'@human-kit/ui': minor
---

Sortable: the dragged item now aims, not the pointer. The target list is the list that the item covers most, and the center of the item gives the position in that list. Before, a card held at its edge stayed on its first column while most of it was over the next column. The target stays in its list until a different list covers clearly more of the item, thus it does not flicker between two lists. An item over no list, for example in the gap between two columns or under a short column, aims at the nearest list. Before, it had no target there. This occurs only inside the area of the lists: a release with the item further out still cancels the drag. Autoscroll now starts from the center of the item. The keyboard drag does not change. This applies to `Kanban` too.
