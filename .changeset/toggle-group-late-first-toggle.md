---
'@human-kit/ui': patch
---

`ToggleGroup` keeps a tab stop when a toggle comes before the first one and no toggle is selected.
No toggle was in the tab order then, and the keyboard could not get into the group.
