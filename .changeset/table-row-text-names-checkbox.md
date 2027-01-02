---
'@human-kit/ui': patch
---

Use the `textValue` prop of `Table.Row` and `DataGrid.Row`. It did nothing. The label of the checkbox of the row now has that text, for example "Select row Ana" and not "Select row 42". Without `textValue`, the label has the `id`, as before.
