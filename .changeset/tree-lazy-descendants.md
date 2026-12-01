---
'@human-kit/ui': patch
---

Tree: with `selectionPropagation="descendants"`, the children of a closed branch are no longer mounted on the first render either. Checking or unchecking a closed branch mounts only that branch, hidden, and emits the same keys as before. After the first paint, the rest of the tree registers in small steps while the browser is idle, so a closed branch with selected nodes deep inside it turns mixed. The new `partiallySelectedKeys` prop renders such branches mixed on the server. On a tree of 5406 nodes with every branch closed, the server sends 12 KB of HTML instead of 1135 KB, and the tree hydrates in 17 ms instead of 720 ms.
