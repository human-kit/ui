---
'@human-kit/ui': patch
---

Return the focus when one action closes a dialog and the dialog below it. The focus went to the page, because the button that opened the upper dialog goes away with the lower one. It now goes to the button that opened the lower one. This applies to a modal `Dialog` or `Drawer` over a different one.
