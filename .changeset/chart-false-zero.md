---
'@human-kit/ui': patch
---

fix(chart): a small value does not read "0" in its name, in the tooltip and in the data table.

- The points with the values 0.0001 and 0.0002 both had the name "0", and a screen reader read zeros. The names are now more precise than the axis.
- A small value next to large ones has its own decimals: 0.0004 in a chart with values up to 1,000 is "0.0004". A slice of 0.04% does not show "0%".
- An axis for one small value, as 0.00025, shows that value. The other tick labels and the values with a `format` do not change.
