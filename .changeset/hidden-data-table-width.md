---
'@human-kit/ui': patch
---

`Chart.DataTable` with the default `visibility="screen-reader"` no longer makes a scroll box around the chart scroll. A table is never narrower than its widest cell, so the 1px hidden table was as wide as its text and gave the box a horizontal scrollbar. The styles that hide the table are now on a box around it.
