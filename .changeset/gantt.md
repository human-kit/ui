---
'@human-kit/ui': minor
---

Add `Gantt`: tasks as bars on a time scale from hours to years, with groups, milestones, progress and dependencies. The user moves and resizes the bars with a mouse, a finger or the keyboard, and a screen reader hears each step. With `rows`, many tasks share one row. `canChange` and `onTaskChange` can refuse a change, also after a promise. The chart draws only the rows and the time on the screen. A finger scrolls on the edge of a bar, and a tap or a hold selects the bar: its edges (`data-handles-active`) then resize it at once.
