---
'@human-kit/ui': patch
---

Fix the overlay of a `Drawer` that a swipe closes. The overlay went away in one frame while the panel was still on its way out, because it closed while it still had `data-swiping`. It now fades with its own transition.

`Drawer.Overlay` also has `--drawer-swipe-strength`, with the same value as the panel. Use it for the duration of the overlay, thus the fade and the panel end at the same time after a flick.
