---
'@human-kit/ui': patch
---

pr: #399

fix(chart): `Chart.DataTable` keeps the rows without a valid value. A row with `null`, `undefined` or `NaN` has an empty cell, as the docs say. Before, the row was not in the table, and a screen reader user did not know that a value was missing. The row still has no point and takes no focus. `Chart.Arc` keeps the row of a negative value too, without a share.
