---
'@human-kit/ui': patch
---

`Checkbox` is unchecked when a `checked` without a binding changes from `true` to `undefined`, as a
native checkbox is. It kept the state of before, for example that of the item that the page showed
first. `indeterminate` does the same.
