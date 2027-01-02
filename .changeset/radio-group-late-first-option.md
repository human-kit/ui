---
'@human-kit/ui': patch
---

`RadioGroup` keeps a tab stop when an option comes before the first one and no option is selected.
No radio was in the tab order then, and the keyboard could not get into the group.
