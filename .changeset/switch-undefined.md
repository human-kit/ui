---
'@human-kit/ui': patch
---

`Switch` goes off when a `checked` without a binding changes from `true` to `undefined`, as a native
checkbox does. It kept the state of before, for example that of the item that the page showed first.
