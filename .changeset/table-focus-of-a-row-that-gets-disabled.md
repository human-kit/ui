---
'@human-kit/ui': patch
---

Move the focus to the next row when the row with the focus becomes disabled in a `Table` or a `DataGrid`. Before, it went to the first header cell, or to the page with `keyboardNavigation="row"`. A control of your own in that row keeps the focus.
