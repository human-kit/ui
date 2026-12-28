---
'@human-kit/ui': minor
---

`Grid`: three more optional modules. `serverRows` from `@human-kit/ui/grid/server` gives the grid rows from a server: your `load` function gets the sort, the filters, the quick search, the groups and the page, typed by the columns. It has infinite scroll and pages, skeleton rows, a retry for each block, groups that load when they open, a selection of "all except these", cell edits and live updates. `exporting` from `@human-kit/ui/grid/export` adds `grid.exports` and an Export menu item: CSV, Excel and PDF files with what the grid shows. A CSV has plain numbers and dates with the separator of the locale. `GridImport` from `@human-kit/ui/grid/import` imports rows from an Excel or CSV file, or from pasted cells, with a choice of columns and a preview of the problems. A `<Grid>` without `columns` now fills its width, and the message of a load error no longer covers the last rows.
