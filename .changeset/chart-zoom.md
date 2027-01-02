---
'@human-kit/ui': patch
---

The pointer finds the correct point of a chart in a page that CSS scales: with `zoom`, with `scale` or `transform` on a parent, or with a `width` in CSS for the SVG. The tooltip stays at its point there too. Before, the chart read the position of the pointer as if the page had its usual size, so the tooltip and the click took a different point, or none.
