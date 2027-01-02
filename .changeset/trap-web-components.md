---
'@human-kit/ui': patch
---

`Tab` reaches the controls of a web component in a dialog, a drawer or a modal popover, also when the component is the first or the last thing in the panel. Before, the trap did not see the open shadow root of the component, and `Tab` went past it. When the trigger itself is in a shadow root, it gets the focus back at the close.
