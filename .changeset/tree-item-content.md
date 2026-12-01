---
'@human-kit/ui': minor
---

Tree: `Tree.ItemContent` wraps the markup of a row that is not a Tree part, such as an icon or a badge. `Tree.Item` renders its content twice, once hidden to register the nodes and once on the visible row. `Tree.ItemContent` renders only on the visible row, so a virtualized tree of thousands of nodes no longer holds a hidden copy of every icon.
