---
'@human-kit/ui': patch
---

`Dialog`, `AlertDialog`, `Drawer` and modal `Popover`: an element of the page that the app moves while the overlay is open is available again after the close. It kept `inert` and `aria-hidden`, thus the user could not press it, and a screen reader did not read it.
