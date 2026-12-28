---
'@human-kit/ui': minor
---

`Grid`: the user can change and add columns, each with an optional module. `@human-kit/ui/grid/rename` renames columns and groups of columns. `@human-kit/ui/grid/duplicate` makes copies of columns. `@human-kit/ui/grid/calculated` adds columns from expressions. `@human-kit/ui/grid/show-as` shows values as a part of a total, a difference, a running total or a rank. `@human-kit/ui/grid/group-edit` changes the total of a group and gives it to its rows, or gives a group a new name. `defineState` keeps these changes when you give it `userColumns: true`.

`applyEdits(items, edits)` from `@human-kit/ui/grid/edit` gives the new array after `onEdit`. A large edit, such as a new total of a group, is also faster.

Columns have `colSpan` in copies, find, edits, exports and server HTML. `rowHeight` can be a function of
the row. `edit` has `search` and `multiple` for a list of options.
