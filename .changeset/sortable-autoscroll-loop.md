---
'@human-kit/ui': patch
---

Fix a drag that scrolled and stopped by turns at the end of a scroller. A list that grew to take the item, for example a Kanban column with padding from `--sortable-list-shift`, gave the scroll more room. The scroll then took the item out of the list, the list shrank, and the scroll went back. The scroll of a drag now stops where the item would leave the lists. The target and the scroll stay still while the pointer is still.
