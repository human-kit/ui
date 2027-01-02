---
'@human-kit/ui': patch
---

`DatePicker.Popover`, `DateRangePicker.Popover` and `TimePicker.Popover` use the full width of the field. With `placement="bottom-end"` the panel ends at the trigger. Before, it ended at the input, and the trigger was out of its edge. With `placement="bottom"` the panel is in the middle of the field. When the trigger is before the input, the panel starts at the trigger. The default placement of a field with the trigger after the input does not change, and neither does the distance to the input. `--trigger-width` is now the width of the field.

An `undefined` value in `placement` or `anchorRef` of these parts now keeps the default. `anchorRef` of `Popover.Content` also accepts an object with a `getBoundingClientRect` method.
