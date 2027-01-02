---
'@human-kit/ui': patch
---

`Input` and `TextArea` keep the caret in its place when a `bind:value` of your code writes a
different text for a key, such as the same text in capitals. The caret went to the end, and the next
letters with it.
