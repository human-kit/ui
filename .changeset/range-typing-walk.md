---
'@human-kit/ui': patch
---

A key in `DateRangePicker.Input` is quicker when `isDateUnavailable` is set and the range is long. The picker asked for each day of the range three times for each key, and now it asks one time. For a range of 19 years, a key takes 17 ms and not 36 ms.
