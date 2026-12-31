---
'@human-kit/ui': patch
---

pr: #290

fix(chart): `Chart.Dot` with categories on the y axis gives the category as the title of the tooltip, as horizontal bars do. The names of the dots, the data table and the arrow keys follow the categories too. Before, the title was the value.
