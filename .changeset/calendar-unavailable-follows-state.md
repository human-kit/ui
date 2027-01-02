---
'@human-kit/ui': patch
---

The days of `Calendar`, `DatePicker` and `DateRangePicker` follow the state that `isDateUnavailable` reads. For example, the function reads a list of booked days that arrives from a server after the calendar is on the page. Before, the calendar kept the first answer of the function for each day until the month changed, so the user could select a booked day.
