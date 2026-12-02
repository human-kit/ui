---
'@human-kit/ui': patch
---

OverflowRow: the row shows its measured layout at the first paint of a server-rendered page. An inline script after the row measures the server markup before the browser paints it. The script hides the items that do not fit and shows the correct chip. The server markup holds a hidden chip for each possible count, so the snippet must be render-pure. The row sets `data-measured` when it has a measure, thus a style for the page without JavaScript can use it.
