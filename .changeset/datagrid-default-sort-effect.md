---
'@human-kit/ui': patch
---

`DataGrid` and `Table` now keep `defaultSortDescriptor` after mount and after hydration. Before, the root cleared it on its second effect run: the sort went back to none, and `onSortChange` received `undefined`. The root also announced "Sorting cleared." in its live region at mount, with no change to the sort. Now it announces only a real sort change.

On the server, the `ColumnResizer` of a fill column now gives the `minWidth` of its column as `aria-valuenow`. Before, it gave `0`, because the server has no header to measure. The browser writes the measured width after hydration.
