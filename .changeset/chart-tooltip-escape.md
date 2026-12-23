---
'@human-kit/ui': patch
---

fix(chart): after `Escape`, `Chart.Tooltip` stays closed until the pointer goes to another point, or leaves the point and comes back. Before, the next move of the pointer opened it again. In Firefox, `Escape` after a tap also opened the tooltip of the focused point.
