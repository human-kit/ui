---
'@human-kit/ui': patch
---

Keep the focus in a modal `Dialog`, `Drawer` or `Popover` when its first or last element is one that `Tab` does not reach.

- A link or a button with `tabindex="-1"` at one of the ends let `Tab` leave the panel, or `Shift+Tab` put the focus on it.
- The same is true for a control in a `<fieldset disabled>`, and for a group of radios at one of the ends.
- `Tab` also stays in the panel after a press put the focus on such an element.
