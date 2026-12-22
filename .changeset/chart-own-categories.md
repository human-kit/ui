---
'@human-kit/ui': patch
---

fix(chart): `Chart.Bar`, `Chart.Line`, `Chart.Area` and `Chart.Dot` with their own `data` put the categories in the order of the rows. Before, the categories of the first series came first. `Chart.Dot` with its own string categories no longer stops with an error.
