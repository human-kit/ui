---
'@human-kit/ui': patch
---

fix(chart): an event handler that you give to `Chart.Plot` runs together with the one of the chart. Before, `onclick`, `onkeydown`, `onfocusin` and `onfocusout` never ran. Your handler runs first. Call `preventDefault()` in `onclick` or `onkeydown` to stop the one of the chart.
