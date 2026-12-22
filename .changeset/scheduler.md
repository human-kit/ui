---
'@human-kit/ui': minor
---

Add `Scheduler`: an event calendar with a day, a week, a month and an agenda view. The user moves, resizes and creates events with a mouse, a finger or the keyboard, and a screen reader hears each step. Use `resources` for columns of people or rooms, `ranges` for blocked time, and `days`, `dayStart` and `dayEnd` for the dates and the hours. `canChange` and `onEventChange` can refuse a change, also after a promise. Each time names its zone, and an event keeps its length over a clock change. A finger scrolls on the edge of an event, and a tap or a hold selects the event: its edges (`data-handles-active`) then resize it at once.
