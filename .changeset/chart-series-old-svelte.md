---
'@human-kit/ui': patch
---

Charts with Svelte 5.31: after a change of the data, the focus and the selection could go to a different point, and points that had to go away could stay. Each point now stays with its data. 1.23.0 and 1.23.1 have this fault.
