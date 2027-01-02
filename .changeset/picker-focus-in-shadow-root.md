---
'@human-kit/ui': patch
---

`DatePicker`, `DateRangePicker` and `TimePicker` know that they have the focus in a shadow root and in the document of an iframe. Before, `data-focus-within` was missing there, and the `onblur` of `DatePicker.Input` and `DateRangePicker.Input` ran at each move between two segments.
