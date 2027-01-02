---
'@human-kit/ui': patch
---

Move the focus with the arrow keys faster in a large `Table` or `DataGrid`. With 1,000 rows and 8 columns in the page, one key takes 6 ms in a `Table`, and it took 50 ms. With 200 columns and virtualized rows it takes 3 ms, and it took 30 ms.
