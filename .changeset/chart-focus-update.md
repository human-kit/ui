---
'@human-kit/ui': patch
---

The focus of a chart stays on its row when the rows change their order, also for the marks of a list in an `{#each}` block. Before, such an update could move the focus to a different row or to the page, and the arrow keys then did nothing. Three more corrections for an update:

- The page does not scroll to the focused point.
- A point that a pointer pressed does not get a focus ring and a tooltip.
- The cells of `Chart.Cell` and of `Chart.Hexbin` keep their elements when the order of the rows of the grid changes.
