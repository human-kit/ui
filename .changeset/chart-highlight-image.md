---
'@human-kit/ui': patch
---

`Chart.Root` has `highlight`: the points of the categories that are not in the list get `data-muted`.
`Chart.Axis` has `skipOverlap`, which hides tick labels that would cover each other. The series
groups and the legend items have `data-series-index`, and the slices have `data-category-index`. The
new `@human-kit/ui/chart/export` gives `chartSvg` and `chartPng`. A sparkline now shows a value
between two gaps as a dot.
