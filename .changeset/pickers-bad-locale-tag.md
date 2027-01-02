---
'@human-kit/ui': patch
---

`DatePicker`, `DateRangePicker`, `TimePicker` and `Clock` use the default locale of the runtime when `LocaleProvider` has a tag that is not valid. Before, `Intl` threw an error and the page did not render. A server that gave the first part of `Accept-Language` to the provider answered with an error to each client that sends `*`.
