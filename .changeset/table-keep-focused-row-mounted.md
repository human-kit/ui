---
'@human-kit/ui': patch
---

Keep the row with the focus in the page when the user scrolls a virtualized `Table` or `DataGrid` away from it. Before, the scroll removed the row: the keyboard lost its place, and a field that the user edited in a cell lost its text. The arrow keys now go on from that row and scroll back to it.
