---
'@human-kit/ui': patch
---

A panel of a `NavigationMenu` stays open when a `Menu`, a `Select`, a `Popover` or a `Dialog` opens from it. Before, the panel closed at once, the overlay went to the corner of the page, and the focus was lost. One Escape and one press now close one thing: first the overlay, then the panel. A page with many navigation menus also has fewer listeners: a closed menu has none on the page.
