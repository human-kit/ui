---
'@human-kit/ui': patch
---

In `DatePicker.Input` and `DateRangePicker.Input`, each segment stays reachable when the locale changes at runtime. Before, a locale with a different order of the day and the month made the picker lose one of the two: the arrow keys skipped it, and a typed date went on to the wrong segment.
