---
'@human-kit/ui': patch
---

`Table` and `DataGrid` with virtualization and Svelte before 5.33.19: after a scroll that did not move the rows, for example to the side, the page stopped its updates until the next scroll. A press on a row did not show a selection. The page now keeps its updates. 1.23.1 and earlier have this fault.
