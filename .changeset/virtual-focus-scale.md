---
'@human-kit/ui': patch
---

A `ComboBox` or an `Autocomplete` with thousands of rows in the page opens and closes faster. Each row that came or went made a copy of the full list of rows. With 10,000 rows, that part of the close took one second, and it now takes some 10 milliseconds.
