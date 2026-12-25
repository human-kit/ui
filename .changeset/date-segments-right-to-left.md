---
'@human-kit/ui': patch
---

DatePicker, DateRangePicker, TimePicker, Clock: in a right-to-left page, the segments and the columns have the order of the date or the time as a text in that locale. Before, `9:30` showed as `30:9`, and a date in Hebrew or English showed from its end. The left and right arrow keys go to the segment or the column at that side, and from the trigger back to the segments.
