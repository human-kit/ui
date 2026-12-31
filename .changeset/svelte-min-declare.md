---
'@human-kit/ui': patch
---

pr: #416

`Link`, `Meter`, `Progress`, `Command`, `TagsInput`, `Table.ColumnResizer` and `DataGrid.ColumnResizer`: they work with Svelte 5.31.0 to 5.34.1. The package accepts those versions, but a page with one of these components gave an error on the server, and `Link`, `Meter` and `Progress` failed in the browser too.
