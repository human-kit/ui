---
'@human-kit/ui': patch
---

Fix `toMarkdown` for bold, italic and struck text with a space at its start or its end. It wrote
`**word **`, which Markdown shows with the asterisks. The space now goes out of the mark. This was
common on Windows, where a double click on a word also selects the space after it.
