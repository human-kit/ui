---
'@human-kit/ui': patch
---

An inline `style` on a panel or a layer does not take away its position any more:

- `Popover.Content`, `Select.Popover`, `ComboBox.Popover`, the popover of the date and time pickers, and `Mention.Popup` stay at their anchor. Before, a `style`, also with the value `undefined`, put the panel at the end of the page.
- `Popover.Overlay`, `Menu.Overlay` and `Dialog.Overlay` stay over the page. They had the same problem.
- `Tooltip.Content` ignored its `style`, and now it uses it.
- A `style` that changes while the panel is open does not move the panel.

`position` in the `style` has no effect in these parts, in `Menu.Content`, in `Toast.Positioner`, and in the parts of `Drawer`. For the overlays and `Drawer.Viewport`, the same is true for `inset`. All the other styles are yours, for example `z-index` or a `max-width`. The available space limits a `max-width` or a `max-height`, and it replaces a keyword such as `max-content`.

`TimePicker.Popover` follows the props that change after the mount, for example `placement`. It kept the first values.
