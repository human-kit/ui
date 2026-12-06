---
'@human-kit/ui': patch
---

DataGrid no longer measures the table again or restyles every cell when its section rows change. A grouped list that loads a page adds and removes a loading section row, and each change rebuilt the column layout. The column width rules are now written again only when their text changes. The container observer now refreshes the widths only when the container width changes.
