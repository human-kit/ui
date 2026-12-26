---
'@human-kit/ui': patch
---

Fix the focus and the swipe of the overlays.

- Drawer: a swipe that starts in a list that scrolls now closes the drawer when the list is at its edge and the swipe goes in the closing direction. Before, the browser took the touch for a scroll and the drawer did not move. If the list can scroll in the direction of the swipe, the list scrolls.
- The focus trap of Popover, Dialog, Drawer and the pickers no longer scrolls the panel when it opens. A long panel stays at its start, and does not jump to its first control.
- Dialog opened from a menu item: when the dialog closes, the focus goes back to the menu trigger. Before, it went to the page body.
- Select: a press with a mouse, a finger or a pen highlights no option when the select has no value. The arrow keys start at the first option or at the last option, as in a menu. A keyboard open and an open with a value do not change.
