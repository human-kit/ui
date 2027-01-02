---
'@human-kit/ui': patch
---

Mount a `Table` or a `DataGrid` with many rows in a time that grows with the number of its cells. It grew with the square of that number: a `Table` of 1,000 rows and 8 columns without a virtualizer stopped the page for more than one minute. It now mounts in two seconds. A virtualized table with many columns also mounts and scrolls faster.
