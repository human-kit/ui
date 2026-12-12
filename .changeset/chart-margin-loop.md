---
'@human-kit/ui': patch
---

Fix a crash of a chart after a data change or a resize. With some fonts and widths, the margin for the axis labels changed the ticks, and the new ticks changed the margin back. The two layouts then replaced each other until the page stopped with the `effect_update_depth_exceeded` error. Now the chart keeps the larger margin and stops.
