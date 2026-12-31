---
'@human-kit/ui': patch
---

Fixes for the server HTML with Svelte versions before 5.52. The package accepts Svelte 5.31.0 and later, but in 1.23.1 and earlier, these parts were incomplete with those versions. Nothing failed, and the page completed itself when it hydrated. Until then, and on a page with no script:

- `DataGrid`: the columns had no width rules, and a cell with a `span` had a width of 0.
- `Tree` with virtualization: there were no rows.
- Charts: the plot did not have the name from `Chart.Title`.
- `ListBox`: a list with items also showed its empty state.
- `Slider.Output` after the thumbs: it did not name their inputs.
- `ScrollArea` (before Svelte 5.43): the native scrollbar did not come back on a page with no script.
