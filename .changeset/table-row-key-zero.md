---
'@human-kit/ui': patch
---

Count the row with the key `0` as a row like the others in `Table` and `DataGrid`. A `Shift` click from that row selected only the row of the click. Select-all also skipped it in a body with its own rows, without `items`. The ids of many lists are their indexes, thus this was the first row.
