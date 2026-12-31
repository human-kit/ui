---
'@human-kit/ui': patch
---

pr: #399

Make the charts faster and lighter, most of all with many points. The elements, their attributes and their names stay the same, with one exception. A dot of `Chart.Dot` has its place in its `d` attribute, and no `transform` attribute. If a style or a test of yours reads or animates that `transform`, change it.

- The points of a series have no reactive block of their own. An update writes only the attributes with a new value, and a move of the focus writes only two points.
- A chart that starts in the browser draws its marks one time, after the axes have their space.
- Numbers of the English locales are written without `Intl.NumberFormat`, with the same text.
