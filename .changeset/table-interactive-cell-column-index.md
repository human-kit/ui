---
'@human-kit/ui': patch
---

Use the `columnIndex` prop of `Table.InteractiveCell` and `DataGrid.InteractiveCell`. The cell ignored it, thus in a row that does not draw all its columns it had the role, the width and the keyboard place of a different column.
