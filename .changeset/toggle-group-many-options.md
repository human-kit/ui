---
'@human-kit/ui': patch
---

`ToggleGroup` mounts a large set of toggles with no selection fast. Each toggle put all of the
toggles in order to find the tab stop, and a group of 1,000 stopped the page for 18 seconds. Now the
toggles share one answer.
