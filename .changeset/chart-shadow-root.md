---
'@human-kit/ui': patch
---

A chart in a shadow root has its keyboard and its tooltip. The arrow keys move the focus, the focused point shows its ring, and the tooltip of a tap stays open. Before, the chart looked for its points in the document, which does not find them there, and each tap in the shadow root counted as a tap outside. The tooltip also works in a chart that a script puts in a frame. And a closed tooltip adds no listener to the page, so a page can have many charts.
