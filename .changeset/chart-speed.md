---
'@human-kit/ui': patch
---

Make the charts faster and lighter. A chart that starts in the browser draws its marks one time, after the axes have their space. A dot of `Chart.Dot` has its place in its `d` attribute and no `transform` attribute. Numbers of the English locales are written without `Intl.NumberFormat`, with the same text.
