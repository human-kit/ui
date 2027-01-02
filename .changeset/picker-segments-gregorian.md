---
'@human-kit/ui': patch
---

The segments of `DatePicker.Input` and `DateRangePicker.Input` use the Gregorian calendar in each locale, as the value does. Before, in a locale with another calendar such as `fa-IR`, a screen reader said the name of a Persian month for a Gregorian month. A locale such as `zh-u-ca-chinese` had no segment for the year.
