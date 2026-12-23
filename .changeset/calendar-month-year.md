---
'@human-kit/ui': minor
---

Let the user select a month and a year in `Calendar`, `DatePicker`, and `DateRangePicker`.

- Add the optional parts `ViewTrigger`, `YearGrid`, and `MonthGrid`. A `Calendar` that does not use them looks and works as before.
- The heading becomes a button that changes the view: days, years, months, days. `ViewTrigger` with `target="month"` or `target="year"` gives a separate button for each.
- `Calendar.Root` has the new props `view` (bindable) and `onViewChange`. The calendar starts in the day view each time that it mounts.
- A pick moves the visible month and the focused day. It never changes the value and never closes the picker.
- `Escape` goes back to the day view. A second `Escape` closes the popover.
- The calendar localizes the new labels in all six languages.
- A year cell and a month cell have `data-hovered` and `data-pressed`. A key that stays down picks one time, also on a day.
- In a year that `minValue` or `maxValue` cuts, the focus goes to the nearest month in the bounds.
