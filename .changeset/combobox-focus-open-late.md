---
'@human-kit/ui': patch
---

A ComboBox with `trigger="focus"` does not open again after an item closes it. This occurred when the first keys came before the frame that opens the list, for example on a busy page.
