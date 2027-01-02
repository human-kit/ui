---
'@human-kit/ui': patch
---

`Field.Label` points at its control in a shadow root and in the document of an `<iframe>`. A press on
the label of a `Checkbox` or a `Switch` did not change it there.
