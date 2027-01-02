---
'@human-kit/ui': patch
---

`Calendar` uses the default locale of the runtime when `LocaleProvider` has a tag that is not valid, such as the `*` of some requests. Before, `Intl` threw an error and the page did not render. This is also for the calendar in `DatePicker` and `DateRangePicker`.
