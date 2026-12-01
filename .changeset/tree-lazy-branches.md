---
'@human-kit/ui': patch
---

Tree: the children of a closed branch are no longer mounted until it opens, and each item now mounts once instead of twice. A tree of 5400 nodes with every branch closed sends 859 KB of HTML instead of 1815 KB, hydrates in about a third of the time, and mounts 600 item contents instead of 6000. A virtualized tree only renders the rows near the viewport on the server too, and no longer jumps 2px per row when it hydrates. Selected and expanded keys under a closed branch are kept. With `selectionPropagation="descendants"` every branch stays mounted, as before, so a selection still reaches descendants that were never shown.
