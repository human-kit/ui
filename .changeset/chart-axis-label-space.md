---
'@human-kit/ui': patch
---

pr: #399

fix(chart): two names of categories on an axis do not touch.

A horizontal axis kept 32 pixels for each category, whatever the width of its label, thus long names went over each other on a narrow chart. Now, when two names of a band or point axis would overlap, or be less than about 4 px apart side by side, the axis shows one of every few names: one in two, one in three, and so on.

- An axis whose names have room is the same as before. An axis whose names your CSS turns is also the same.
- The tooltip, the data table and the names of the points keep each category.
- The axis measures after the mount, thus a server render has all of the names.
- On a horizontal axis with a band scale, `Chart.Grid axis="x"` keeps the same ticks as the axis. A resize or new values do not measure all of the labels again.
