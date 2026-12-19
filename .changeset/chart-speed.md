---
'@human-kit/ui': patch
---

Make the charts faster and lighter. A chart that starts in the browser draws its marks one time, after the axes have their space. A series of `Chart.Line` or `Chart.Area` with hidden points (`r={0}`, the default of `Chart.Area`) and more than 50 points now has a `[data-point]` element only for the tab stop, the focused point and the selected point: the keys, the tooltip, the selection and `Chart.DataTable` work on all of the points as before. A dot of `Chart.Dot` has its place in its `d` attribute and no `transform` attribute. Numbers of the English locales are written without `Intl.NumberFormat`, with the same text.
