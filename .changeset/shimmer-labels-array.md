---
'@human-kit/ui': patch
---

Fix `Shimmer.Status` when the parent gives the same `labels` in a new array again and again, as at each
word of an answer. The timer started again each time, and the next label did not come.
