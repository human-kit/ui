---
'@human-kit/ui': patch
---

Fix a floating panel that grows after its first position. When the content of a popover, a menu, a select or a combobox grew, for example when the options loaded or the filter changed, the panel stayed on its side, squashed to the space left, and did not flip to the side with more room. The panel now flips as if it had its full height.

- A panel that fits on its side does not change. A list with its own smaller limit does not flip.
- A list that the user scrolled keeps its scroll.
