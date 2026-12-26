---
'@human-kit/ui': patch
---

Fix six problems in `Calendar`, `DatePicker`, and `DateRangePicker`.

- `DatePicker` segments have `aria-invalid`, and `DatePicker.Input` has `data-invalid`, when the typed date is outside `minValue` and `maxValue` or is unavailable. A screen reader now tells that the date is invalid.
- `DateRangePicker` does not swap a typed range whose end is before the start. Both inputs are invalid, the texts stay as typed, and the picker publishes no value.
- `Calendar`, `DatePicker`, and `DateRangePicker` open on the nearest allowed day when there is no value and today is outside `minValue` and `maxValue`. The first month has a day to select.
- In a right-to-left layout, the arrow keys in the calendar follow the grid. The `ArrowLeft` key goes to the next day, and the `ArrowRight` key goes to the previous day.
- A typed leap day stays. The user can type 02/29/2028 in the sequence month, day, year. Before, the picker changed it to 02/28/2028 because the first digits of the year are never a leap year.
- The bounds demos of `DatePicker` and `DateRangePicker` follow today, so that they do not expire.
