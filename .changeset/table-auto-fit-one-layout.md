---
'@human-kit/ui': patch
---

Set the automatic width of a column (a double click on the resize handle, or `End`) much faster in a `Table` or a `DataGrid` with many rows in the page. With 1,000 rows it takes 45 ms, and it took 2 seconds. In a shadow root, the width now also follows the styles of that root.
