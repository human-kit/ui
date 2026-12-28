---
'@human-kit/ui': minor
---

`Grid`: two more optional modules. `pivoting` from `@human-kit/ui/grid/pivot` adds a pivot of the rows:
pass `bind:pivot` with rows, columns, values and filters, typed by the items. It has generated columns
with groups, totals and subtotals, date parts, values as a part of a total, a sort by each value, the
source rows of a cell, and `PivotPanel` to change the fields with a drag or with the keyboard.
`serverRows` shows the columns of a pivot that the server calculates. `createFormulas` from
`@human-kit/ui/grid/formula` adds formulas in cells and columns: an editor with suggestions and colored
references, `FormulaBar`, errors with their reason, fill, copy and paste that move the references, undo,
an Excel file with the formulas and tools for agents. On a touch screen, two taps on a cell of a range
now open its editor, and the fill handle no longer takes them.
