---
'@human-kit/ui': patch
---

Close a floating part or an overlay at once when its transition or its animation is `none`. Tailwind's `transition-none` leaves the duration of the other classes, thus a panel with no motion stayed on the page for that time. The wait is now also correct for a list of properties or animations, where each one has its own duration and delay.
