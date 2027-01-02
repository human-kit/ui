---
'@human-kit/ui': patch
---

Keep the focus in `Table` and `DataGrid` when the rows or the columns change. Before, it went to the page, and the keyboard had to start again:

- A row or a column that moves, for example in a list that sorts itself again, keeps the focus.
- When the row with the focus goes away, the row that takes its place gets the focus, in the same column.
- In a body with its own rows, without `items`, the arrow keys and `aria-rowindex` follow the new order.
