---
'@human-kit/ui': patch
---

Make the selection and the edits of a long `Table` or `DataGrid` faster. With 100,000 rows, a click on a row takes 6 ms, and it took 45 ms. To change one row with all the rows selected takes 24 ms, and it took 190 ms. To select all the rows takes 40 ms, and it took 170 ms. An edit of one row takes 2 ms, and it took 26 ms.
