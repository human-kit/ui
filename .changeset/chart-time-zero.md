---
'@human-kit/ui': patch
---

fix(chart): a time scale on the y axis starts at the first date of the data, not at the year 1970. The same applies to the x axis of a chart with its categories on the y axis. Give `zero: true` to the scale to keep 1970. A bar whose value is a date starts at the edge of the plot.
