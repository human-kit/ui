---
'@human-kit/ui': patch
---

A double click acts only when both presses landed on the same element. Chrome on Android merges two quick taps on adjacent rows into one double click on the second row. Before this fix, `TransferList.Item` then moved that row to the other list. The same check is now in `Table.ColumnResizer`, `DataGrid.ColumnResizer`, `Table.InteractiveCell` and the row action of `Table.Root` and `DataGrid.Root`. The mouse and the keyboard work as before.
