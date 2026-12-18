---
'@human-kit/ui': patch
---

Fix three problems of the overlays on touch screens and with the focus.

- `Menu.ContextTrigger`: after a long press, the phone sends `mousedown`, `mouseup` and `click` for the same finger. These events closed the menu that the long press opened. The long press now ignores them until the `click`, or until the next press.
- `Menu`: a press with a mouse, a finger or a pen opened the menu with the first item highlighted, and on a touch screen that item looked pressed. The focus now goes to the menu, and no item is highlighted. The arrow keys then go to the first or the last item. A keyboard open still highlights the first or the last item.
- `Dialog`, `Drawer`, `Popover` and `Menu`: when the parent set a bound `open` to `false`, the focus did not go back to the trigger. It now goes back as it does after `Escape`. The focus stays where it is when the user moved it to a different element.
