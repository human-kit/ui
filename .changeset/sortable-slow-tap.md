---
'@human-kit/ui': patch
---

pr: #401

Fix `Sortable` and `Kanban`: a slow tap on a button or a link in an item works again. A finger that stayed there longer than `touchDelay` lifted the item, and the button got no click. A menu button on a Kanban card did not open its menu. The item now lifts from such a control only when the finger moves after the delay, thus a tap gives no lifted look, no haptics and no `onDragStart`.
