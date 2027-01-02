---
'@human-kit/ui': patch
---

Let the user work with a filter field or a button in a `Table.ColumnHeaderCell` or a `DataGrid.ColumnHeaderCell`. A click on it moved the focus to the cell, thus the user could not write in a field. The arrow keys, `Home` and `End` also moved the focus of the grid and not the caret. From a button, the arrow keys now go on from its own column.
