---
'@human-kit/ui': patch
---

Fix an axe `aria-allowed-attr` violation in the footer cells of Table and DataGrid. A footer cell has no role, and `aria-colindex` is not allowed on an element with no role, so the cell no longer has it.
