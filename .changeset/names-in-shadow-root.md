---
'@human-kit/ui': patch
---

`Checkbox`, `Switch` and `RadioGroup.Item` get their name from a `<label for>` in the same shadow root. Before, only the labels of the document counted, and a screen reader read no name.
