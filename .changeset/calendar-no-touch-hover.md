---
'@human-kit/ui': patch
---

A day of a calendar does not keep `data-hovered` after a tap. Before, the hover style stayed on the day until the next tap in a different place. The cells of the month view and the year view already had no hover from a finger.
