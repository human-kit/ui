---
'@human-kit/ui': patch
---

When two triggers open the same `Dialog`, `Drawer`, `Popover` or `Menu`, the layer belongs to the trigger that opened it. The focus goes back to that trigger, and the panel of a popover or a menu goes at it. Before, each layer belonged to the last trigger of the page.
