---
'@human-kit/ui': patch
---

Tree: with `selectionPropagation="descendants"`, a branch is now checked when all of its selectable children are checked one by one. Before, it stayed mixed. Its key goes into `selectedKeys`, the same as when you check the branch itself. When you clear one of these children, the branch becomes mixed again and its key goes out. This also applies at deeper levels, to branches that are closed and not mounted yet, and around disabled children. A disabled branch never goes into `selectedKeys`, but it passes the state to its parent.
