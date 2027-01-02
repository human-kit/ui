---
'@human-kit/ui': patch
---

Give all the columns of a `Table` or a `DataGrid` their widths back when the user cancels a resize with `Escape`. Before, only the resized column went back. The `fr` and `%` columns kept a fixed width in px, thus they did not follow the width of the table any more.
