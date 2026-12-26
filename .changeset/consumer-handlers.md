---
'@human-kit/ui': patch
---

An event handler that you give to a part runs together with the handler of the part. In these parts, a handler such as `onkeydown` or `onclick` replaced the one of the part, or never ran:

- the items and the content of Menu
- the root, the rows, the cells, the header cells, the column resizer and the checkbox of Table and DataGrid
- the root and the checkbox of Tree
- `ComboBox.Clear`, `ComboBox.Popover` and `ComboBox.Tag`
- the triggers of Calendar, DatePicker and DateRangePicker
- the focus handlers of `Sortable.Item`, `Sortable.Handle` and `ColorPicker.SwatchList`

Your handler runs first, except in Menu. Call `preventDefault()` in it to stop the handler of the part. In Menu, your handler runs after the one of the part.
