---
'@human-kit/ui': patch
---

`Chart.Tooltip` goes with the keyboard also when the pointer rests on the plot. Before, after a click on a point, the arrow keys moved the focus but the tooltip stayed at the first point. The tooltip comes back to the pointer when the pointer moves.
