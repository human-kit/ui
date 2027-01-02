---
'@human-kit/ui': patch
---

Let the arrow keys go past a hidden column from a column resize handle of `Table` and `DataGrid`. Before, the focus stayed on the handle when the next column was hidden. The left arrow also skipped the handle of the column before a hidden one.
