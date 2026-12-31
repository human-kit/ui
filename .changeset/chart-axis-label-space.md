---
'@human-kit/ui': patch
---

pr: #399

The category labels of a horizontal `Chart.Axis` do not touch on a narrow chart. The axis kept 32 pixels for each category, whatever the width of its label, thus long names went over each other.

- The axis measures the labels and shows each category, one in two, one in three, and so on, until they have space between them.
- A resize and new values do not measure the labels again.
- `Chart.Grid axis="x"` keeps the same ticks as the axis.
