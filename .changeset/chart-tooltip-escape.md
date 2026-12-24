---
'@human-kit/ui': patch
---

fix(chart): `Escape` closes `Chart.Tooltip` wherever the focus is, and the tooltip stays closed.

- `Escape` also works when the focus is not in the plot. Thus a user of a mouse can close the tooltip without a move of the pointer. One `Escape` closes one thing: a dialog that holds the chart stays open.
- The tooltip stays closed until the pointer goes to another point, or leaves the point and comes back. Before, the next move of the pointer opened it again. In Firefox, `Escape` after a tap also opened the tooltip of the focused point.
