---
'@human-kit/ui': patch
---

`RadioGroup` mounts a large set of options with no selection fast. Each radio put all of the radios
in order to find the tab stop, and a group of 1,000 stopped the page for more than 20 seconds. Now
the radios share one answer.
