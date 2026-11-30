---
'@human-kit/ui': patch
---

Floating panels (tooltip, popover, menu, select, the pickers and the anchored toast) and their arrows are placed on whole device pixels. A fractional position painted one way while the enter animation held the panel on its own layer and another once it settled, so the panel jumped a pixel as it finished opening.
