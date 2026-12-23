---
'@human-kit/ui': patch
---

An inline `style` on `Popover.Content`, `Select.Popover`, `ComboBox.Popover`, the popover of the date and time pickers, or `Mention.Popup` keeps the panel at its anchor. It replaced `position: fixed` before, also with the value `undefined`, and the panel went to the end of the page. `Tooltip.Content` ignored its `style`, and now it uses it. A `style` that changes while the panel is open does not move the panel. A `position` in the `style` of `Menu.Content` or `Toast.Positioner` has no effect. An inline `max-width` or `max-height` stays, and the available space limits it.

`TimePicker.Popover` follows the props that change after the mount, for example `placement`. It kept the first values.
