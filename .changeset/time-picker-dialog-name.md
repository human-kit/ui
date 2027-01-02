---
'@human-kit/ui': patch
---

The dialog of `TimePicker.Popover` has a name in the language of the locale, as the dialogs of `DatePicker` and `DateRangePicker` have. Before, a screen reader said "Time picker" in each language. An `aria-label` of your own replaces it.
