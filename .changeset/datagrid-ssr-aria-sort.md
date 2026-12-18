---
'@human-kit/ui': patch
---

`DataGrid` and `Table` now write `aria-sort` on the server, so hydration does not change it. The sorted column gets `ascending` or `descending` from `sortDescriptor` or `defaultSortDescriptor`. Before, the server wrote no `aria-sort`, because a header cell writes its attributes before its `SortTrigger` registers.

A column that is not sorted no longer has `aria-sort="none"`. WAI-ARIA advises `aria-sort` on one header at a time, and the server cannot know which other columns are sortable. Use `data-sortable` to style a sortable column. A sorted column now has `aria-sort` also when it has no `SortTrigger`.
