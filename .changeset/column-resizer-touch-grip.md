---
'@human-kit/ui': patch
---

Make the grip of a column resize easier to take with a finger. The grip of `DataGrid.ColumnResizer` and `Table.ColumnResizer` was 0.75rem (12 px) wide, and half of it was over the next column. On a touch screen, with a coarse pointer, the grip is now 1.5rem (24 px) wide. The visible line stays at the center. A mouse keeps the grip of 0.75rem.
