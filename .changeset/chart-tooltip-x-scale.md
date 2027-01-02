---
'@human-kit/ui': patch
---

`Chart.Tooltip` with `mode="x"` does half of the work for each move of the pointer over a chart with many points. For 100,000 points, a move took about 56 ms, and now it takes about 28 ms.
