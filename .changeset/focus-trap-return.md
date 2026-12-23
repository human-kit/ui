---
'@human-kit/ui': patch
---

Return the focus when one action closes a dialog or a drawer together with a layer over it. The focus went to the page, because the button that opened the upper layer goes away with the lower one. It now goes to the button that opened the lower one. The upper layer can be a `Dialog`, a `Drawer`, a `Popover` or a `Menu`.
