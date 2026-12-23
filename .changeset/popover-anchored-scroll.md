---
'@human-kit/ui': patch
---

fix(popover): a non-modal popover stays open when the browser scrolls to keep the page in its place. When content above the trigger changed its height, that scroll closed the panel of Popover, Select and ComboBox, sometimes immediately after a touch.
