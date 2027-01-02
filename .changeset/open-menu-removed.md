---
'@human-kit/ui': patch
---

A `Menubar` and a `NavigationMenu` close when their open item goes away from the page. Before, they stayed in the open state: the pointer opened each menu that it went over, and the viewport stayed as an empty box.
