---
'@human-kit/ui': patch
---

pr: #399

fix(chart): a chart from a server moves less when the browser measures it.

The server guesses the space of the axes from the texts of their labels. Before, it used the smallest margins, and a chart with long labels moved to the side at the start.

The order of the parts does not change the scales on the server. Before, a grid or an axis did not see the values of a mark with its own data, a stack or a rule after it. The server sent a chart with other scales, or without the shapes. It now renders such a chart again.

A chart from a server without a `width` now looks like the chart of the browser. The server draws it for a container of 320 px, the width of a chart on a phone, and CSS takes the drawing to the width of the container without JavaScript: the plot fills it between its margins, and the text and the round shapes keep their size. Before, the whole drawing of 640 px was small on a phone and then jumped to its real size. A chart with a round mark, for example `Chart.Arc`, is in the middle of its container at its real size. For round shapes of your own, give `preserveAspectRatio="xMidYMid"` to `Chart.Plot`.

Without `width`, the round values of a domain along x do not depend on the width of the chart now, thus a resize does not move the marks to another domain.
