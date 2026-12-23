---
'@human-kit/ui': patch
---

fix(chart): `Escape` closes `Chart.Tooltip` also when the focus is not in the plot. Thus a user of a mouse can close it without a move of the pointer. One `Escape` closes one thing: a dialog that holds the chart stays open.
