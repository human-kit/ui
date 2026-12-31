---
'@human-kit/ui': patch
---

pr: #399

Show the focus ring of a chart point for Option+Tab on Apple platforms. Safari uses these keys to go to the next element. After a click, the chart did not count them as keyboard navigation, and `data-focus-visible` stayed off.
