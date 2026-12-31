---
'@human-kit/ui': patch
---

pr: #399

fix(chart): `bind:selected` follows a change of the data. Before, it kept the old point: without a `key`, the chart showed one row as selected and the value held a different row. It now holds the point that has the key, with its new values. It is `null` when the point is not in the new data.
