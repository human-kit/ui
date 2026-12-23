---
'@human-kit/ui': patch
---

fix(chart): the plot of a chart from a server moves less when the axes measure their labels.

The server guesses the space of the axes from the texts of their labels. Before, it used the smallest margins, and a chart with long labels moved to the side at the start. The chart in the browser is the same as before.
