---
'@human-kit/ui': patch
---

fix(chart): a chart from a server moves less when the browser measures it.

The server guesses the space of the axes from the texts of their labels. Before, it used the smallest margins, and a chart with long labels moved to the side at the start.

The chart of the server also fills its container, and not only its width. Before, a chart without a `width` was small on a phone and in the middle of a wide box until the first measure. A chart with a round mark, for example `Chart.Arc`, keeps its proportions. For round shapes of your own, give `preserveAspectRatio="xMidYMid"` to `Chart.Plot`.
