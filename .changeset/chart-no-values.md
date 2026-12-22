---
'@human-kit/ui': patch
---

fix(chart): a chart without values shows no tick labels. Before, an empty `data` made an axis from 0 to 1, and a time scale repeated one label. A `domain` in `xScale` or `yScale` still gives ticks.
