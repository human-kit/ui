---
'@human-kit/ui': minor
---

`DatePicker` and `DateRangePicker` have a `required` prop, and a form now enforces the `required` of `TimePicker`. The form refuses a submit while the picker is empty, as it does for an empty required `Select`. The browser shows its message at the input, and the focus goes to the first empty segment. Each segment gets `aria-required`.

This changes a form that you have with an empty `<TimePicker.Root required>`. It sent an empty value before, and the browser now refuses it. Remove `required`, or put `novalidate` on the form, to keep the old behavior.
