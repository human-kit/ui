---
'@human-kit/ui': patch
---

pr: #394

fix(combobox, select): in a short viewport, for example with the keyboard of a phone open, only one part of the popover scrolls. A list with `overflow-y: auto` now stays inside the padding and the border of its panel. The list is then the only part that scrolls.
