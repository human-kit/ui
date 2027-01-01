---
'@human-kit/ui': patch
---

`Table` and `DataGrid` threw `state_unsafe_mutation` in the browser with Svelte 5.31.0 to 5.34.7, and the table did not show. They work with those versions now. 1.23.1 and earlier have this fault.
