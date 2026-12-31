---
'@human-kit/ui': patch
---

pr: #399

fix(chart): `Chart.Bar`, `Chart.Line`, `Chart.Area` and `Chart.Dot` with their own `data` put the categories in the order of the rows. Before, the categories of the first series came first.
