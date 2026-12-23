---
'@human-kit/ui': patch
---

`DatePicker.Trigger`, `DateRangePicker.Trigger` and `TimePicker.Trigger` get a default accessible name when they have no text, such as a trigger with only an icon: "Choose date" or "Choose time", in the locale of the picker. A trigger whose content names itself keeps that name: text, an image with an `alt`, an `svg` with a `role="img"` and an `aria-label`, or an inner `aria-label`. An `aria-label` of the consumer replaces the default. The server renders no default, because it cannot see what the content names, and the default follows the content afterwards: a trigger that is empty and later shows the chosen date loses it.
