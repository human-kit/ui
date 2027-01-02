---
'@human-kit/ui': patch
---

`Chart.Bar` with `layout="stacked"` and `labels` draws its bars. A stacked layout has no labels, but the two props together stopped the chart with an error. And the chart now makes space for `labels` that come after the mount, and gives the space back to the bars when they go. Before, the edge of the chart cut those labels.
