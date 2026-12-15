---
'@human-kit/ui': patch
---

Sortable and Kanban: an item or a list without a shift now carries `--sortable-shift` or `--sortable-list-shift` of `0px`. Before, a Sortable inside an item or a list got the shift of its parent. Thus the cards of a Kanban column that makes room for a column moved out of their column.
