---
'@human-kit/ui': patch
---

perf(sortable): less work for each item at mount and during a drag

- The root and the list now write the state of a drag on the items that show it. Before, each `Sortable.Item` read the drag, the tab stop of its list and the pending focus, and each change ran a check in every item. A list of 200 items mounts in about 25% less time and keeps about 35% less memory.
- A pointer drag asks for an animation frame only while the item is near an edge that can scroll, and one time after a scroll. Before, it asked for every frame, and on a busy page the browser held each pointer move until the next frame. Auto-scroll now starts on the next pointer move, scroll or resize that puts the item near an edge.
- The move that picks an item up finds the target and paints one time, not two. A release at the place of the last move does not find the target again, and a drop reads the rect of the item only when `onDragEnd` is set.
- No change to the props, to the HTML or to the keyboard and screen reader behaviour. `Kanban` gets the same gains.
