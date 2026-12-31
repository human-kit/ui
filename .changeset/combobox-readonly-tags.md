---
'@human-kit/ui': patch
---

pr: #292

A read-only `ComboBox` with more than one selection keeps its tags. `Backspace` and `Delete` removed them, and `ComboBox.TagRemove` was still in the page. The arrow keys still move through the tags. In a read-only input, `Backspace` no longer goes to the browser, which can then go to the last page.
