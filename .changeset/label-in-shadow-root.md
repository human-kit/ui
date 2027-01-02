---
'@human-kit/ui': patch
---

`Checkbox`, `Switch` and `RadioGroup.Item` take their name from a `<label for>` in a shadow root. A
screen reader found no name for them there.
