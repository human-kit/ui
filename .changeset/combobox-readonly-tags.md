---
'@human-kit/ui': patch
---

A read-only `ComboBox` with more than one selection keeps its tags. `Backspace` and `Delete` removed them, and `ComboBox.TagRemove` was still in the page. The arrow keys still move through the tags.
