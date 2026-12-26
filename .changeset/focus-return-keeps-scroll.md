---
'@human-kit/ui': patch
---

`Dialog` and `Drawer` do not scroll the page at the close. The focus goes back to an element that can be off the screen, for example when a shortcut opened the dialog, and the page or the pane jumped to it.
