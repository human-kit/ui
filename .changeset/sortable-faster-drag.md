---
'@human-kit/ui': patch
---

Sortable: a drag costs less. The list reads the order of its items in one pass, the shifts of the items are computed once for each change of the target, and the items and handles take their focus through delegated events. Autoscroll now looks for a container under the pointer only near an edge of the window or of a scrollable container around the lists or the item of the drag. Only those containers scroll; a scrollable area without a list in it no longer scrolls during a drag, since its scroll cannot show a place for the item.
