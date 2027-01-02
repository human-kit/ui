---
'@human-kit/ui': patch
---

A calendar with `selectionMode="range"` stays quick when the first day of the range is years away from the visible month. Each day of the month walked the full range to find an unavailable day. Now one walk gives the answer for all the days. With a start 26 years before the visible month, a change of the month takes 19 ms and not 355 ms.
