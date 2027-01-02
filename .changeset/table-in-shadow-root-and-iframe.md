---
'@human-kit/ui': patch
---

Let the keyboard move the focus in a `Table` or a `DataGrid` in a shadow root or in an iframe. Before, the grid forgot its focused cell after each arrow key, thus each second key went back to the first header cell. In an iframe, the pointer now also resizes a column.
