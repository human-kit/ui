---
'@human-kit/ui': patch
---

pr: #399

`Chart.Tooltip` stays fully visible near each edge of a chart. Before, it was always above the point, and a box with `overflow` cut the tooltip of a high point.

- Without room above the point, it goes below or to one side. It stays in the window and in each ancestor that cuts it.
- It does not cover the point when another place has room. For a bar, it does not cover the bar.
- On a touch screen, it stays away from the finger.
- It does not jump between two sides while the pointer moves along points near the limit.
- Its width does not change with its position.
