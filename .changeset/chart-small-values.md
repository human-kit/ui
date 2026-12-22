---
'@human-kit/ui': patch
---

fix(chart): the names of the points are as precise as the axis. Before, the points with the values 0.0001 and 0.0002 both had the name "0", and a screen reader read zeros. The tooltip and the data table also show the full values.
