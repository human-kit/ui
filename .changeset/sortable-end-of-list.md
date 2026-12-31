---
'@human-kit/ui': patch
---

pr: #401

Fix the end of a list in a drag of `Sortable` and `Kanban`, mostly seen with a finger.

- A card under a short column now goes to that column, not to a taller column next to it. In a list of lists, a list takes the whole of its column.
- A pointer past the middle of the last item now puts the item after it, also while the center of the dragged item is still above it.
- A list keeps the target in the room that it opens for the item.
- A release with the pointer on the lists is no longer a cancel when the dragged item hangs past them.
