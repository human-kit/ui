---
'@human-kit/ui': patch
---

Keep `Table` and `DataGrid` in the sequence of the `Tab` key when the first column is hidden. The tab stop stayed on the hidden header cell, thus the keyboard could not go into the grid. It is now on the first header cell that shows, and it moves when `hiddenColumns` changes.
