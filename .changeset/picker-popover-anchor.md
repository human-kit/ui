---
'@human-kit/ui': minor
---

`DatePicker.Popover`, `DateRangePicker.Popover` and `TimePicker.Popover` now hang from the start edge of the input, as `ComboBox` and `Select` do. Before, the popover was centered under the small trigger button. It could go far outside the field. The default `placement` of `TimePicker.Popover` is now `bottom-start`. It was `bottom`.

An explicit `placement` of the application still wins, and so does a new `anchorRef` prop of `Popover.Content`. With no input, the popover hangs from the trigger, as before.
