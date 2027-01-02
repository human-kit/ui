---
'@human-kit/ui': patch
---

The segments of `DatePicker`, `DateRangePicker` and `TimePicker` take the digits of each script, such as the ones of an Arabic, a Persian or an Indian keyboard, and the full-width ones of Japanese. Before, these keys did nothing, and the user could not type a date or a time. The value and the segments keep the digits from 0 to 9.
