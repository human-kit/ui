---
'@human-kit/ui': patch
---

`DatePicker.Trigger`, `DateRangePicker.Trigger` and `TimePicker.Trigger` get a default accessible name when they have no text, such as a trigger with only an icon: "Choose date" or "Choose time", in the locale of the picker. A trigger with text keeps that text as its name, and an `aria-label` of the consumer replaces the default.
