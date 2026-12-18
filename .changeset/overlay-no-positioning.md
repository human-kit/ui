---
'@human-kit/ui': minor
---

Add `positioning` to `Menu.Content` and `Popover.Content`. Set `positioning={false}` to render the panel in place, for example as an action sheet or a bottom sheet in a `Drawer.Content`. Then the panel has no position style and no portal.

- The overlay around the panel holds the focus trap. The menu and the popover do not add a second trap, scroll lock or hidden page.
- A press or the focus in that overlay does not close the panel. Thus the user can drag the sheet.
- The focus trap no longer moves a focus that a part in the panel already placed when the trap starts, unless you give `initialFocus`.
