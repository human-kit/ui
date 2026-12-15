---
'@human-kit/ui': minor
---

A press outside an open overlay that closes it now does nothing more. Before, the same press also activated the element under it: on Android, a tap outside a menu closed the menu and opened the card link under it. This applies to a mouse, a touch, and a pen, as in the native menus of desktop systems. It applies to `Menu`, the context menu of `Menu.ContextTrigger`, `Select`, `Popover`, `Dialog`, `Drawer`, and the popovers of `DatePicker`, `DateRangePicker`, and `TimePicker`. The press still moves the focus to where it lands. Only its `click` stops. A drag or a scroll that starts outside does not change, and the next press acts as usual. The `Escape` key, a `Tab` out, and a close by code do not change. A press on the trigger still closes the overlay once.

The overlays that let the user operate the page do not stop the press: a `Popover.Content` with `nonModal`, a `Drawer` with `modal={false}`, and the list of a `ComboBox`. A press in a parent menu closes only its submenu, and it still activates the item that it hits.

The `clickOutside` action has a new `consumePress` option, `true` by default. Its handler can return `false` when the press closed nothing.
