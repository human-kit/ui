---
'@human-kit/ui': patch
---

DatePicker and DateRangePicker keep a typed day as typed.

- A typed digit no longer compares the day with the month and the year in the field. Those can still hold an earlier date. Before, 31/12 typed over 15/11 gave 11/02.
- A typed or erased month or year no longer cuts the day. A date that does not exist, such as 31/11, stays as typed: the picker marks it invalid and publishes no value.
- The arrow keys and the page keys step a date as before, and keep it inside the month.
