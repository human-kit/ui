---
'@human-kit/ui': patch
---

An inline `style` on a panel or an overlay does not take away its position any more:

- `Popover.Content`, `Select.Popover`, `ComboBox.Popover`, the popover of the date and time pickers, and `Mention.Popup` stay at their anchor. Before, a `style`, also with the value `undefined`, put the panel at the end of the page.
- `Popover.Overlay`, `Menu.Overlay` and `Dialog.Overlay` stay over the page with a `style` that only sets, for example, a color. A `position` in the `style` still wins, for a layer in a box.
- `Tooltip.Content` ignored its `style`, and now it uses it.
- A `style` that changes while the panel is open does not move the panel.

In a panel at an anchor, `position` in the `style` has no effect, because the coordinates need the one of the library. All the other styles are yours, for example `z-index` or a `max-width`. The available space limits a `max-width` or a `max-height`, and it replaces a keyword such as `max-content`.

`TimePicker.Popover` follows the props that change after the mount, for example `placement`. It kept the first values.
