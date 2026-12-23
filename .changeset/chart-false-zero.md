---
'@human-kit/ui': patch
---

fix(chart): a small value next to large ones does not read "0". Before, 0.0004 in a chart with values up to 1,000 was "0" in its name, in the tooltip and in the data table. Now it is "0.0004", and a slice of 0.04% does not show "0%". The tick labels and the values with a `format` do not change.
