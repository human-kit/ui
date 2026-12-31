---
'@human-kit/ui': minor
---

pr: #399

feat(chart): `Chart.Tooltip` has `mode="x"`, which shows all of the series at the x value nearest to the pointer.

The pointer can be at any height in the plot, and a vertical rule (`data-tooltip-rule`) shows the x value. The box has one line for each series, in the order of the legend, with the values at the end. It works with the keyboard and with a finger, and for bars it shows all of the series of the category. The `children` snippet receives `points`, the points of all of the series. The default is `mode="point"`, as before.
