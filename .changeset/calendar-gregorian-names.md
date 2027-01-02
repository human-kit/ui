---
'@human-kit/ui': patch
---

The heading, the names of the months, the years and the accessible names of the days in a calendar are always the ones of its days. Before, a locale with another calendar such as `fa-IR` showed a Persian month and year over the days of a Gregorian month. A Buddhist year, as in `th-TH`, stays, because its months are the same. A calendar also makes its `Intl` formatters one time and not for each calendar.
