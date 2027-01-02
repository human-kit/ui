---
'@human-kit/ui': patch
---

Write no `state_proxy_equality_mismatch` warning in the console of a dev server when the user sorts a `Table` or a `DataGrid`. A change of the selection, the sort, the widths or the hidden columns also does its work one time now, and not two times.
