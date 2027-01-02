---
'@human-kit/ui': patch
---

The `Backspace` key of an Android keyboard erases in the segments of `DatePicker`, `DateRangePicker` and `TimePicker`. That keyboard does not name the key, and only the `beforeinput` event tells what it does. Before, the key did nothing, so the user could not erase a date or a time.
