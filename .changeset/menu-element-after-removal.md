---
'@human-kit/ui': patch
---

The `element` binding of each `Menu` and `Menubar` part is `null` after the part goes away. Before, it kept the element that left the page.
