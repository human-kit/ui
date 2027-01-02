---
'@human-kit/ui': patch
---

`Chart.Title` names the chart also when you give it an `id`. Before, the plot and the data table looked for the id that the component makes, which was not in the page, so they had no accessible name.
