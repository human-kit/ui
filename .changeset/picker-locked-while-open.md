---
'@human-kit/ui': patch
---

The focus stays in the open panel of `DatePicker` and `DateRangePicker` when the picker becomes `disabled`. Before, it went to the page, because the calendar cannot have the focus then. The panel stays open, as the one of `Popover`, `Menu` and `Select` does. When `DatePicker`, `DateRangePicker` or `TimePicker` becomes `readonly` while its panel is open, the focus goes to the input at the close. Before, it went to the page, because a read-only picker has no trigger.
