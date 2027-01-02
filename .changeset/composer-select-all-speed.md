---
'@human-kit/ui': patch
---

`Composer` with a toolbar is faster after `Select all` in a long text. The state of the code block
button read the text again for each block. With 2,000 paragraphs, it took 15 times as long.
