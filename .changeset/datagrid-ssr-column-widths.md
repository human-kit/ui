---
'@human-kit/ui': patch
---

`DataGrid` and `Table` now render an `fr` column at its final width on the server. Before, the server gave it its `minWidth`, and the column grew at hydration. Now the server writes the same `calc()` rule that the browser writes after it measures the box. Thus the column fills the remaining space at the first paint, and hydration does not move the header or the cells. This applies to a column with an `fr` width, and to a column without a width in a grid that has a `ColumnResizer`.

`defaultColumnWidths` now stays after hydration and after mount. Before, the root cleared it on its second effect run, and each column went back to its own width. On the server, the sum of `defaultColumnWidths` or `columnWidths` is now a minimum width for the grid, not its width. Before, a list with only some of the columns made the grid too narrow.

A `%` column still has its `minWidth` on the server. In `Table`, an `fr` column also keeps its `minWidth` on the server when `ssrMinTableWidth` is set.
