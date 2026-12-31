---
'@human-kit/ui': patch
---

pr: #292

`Escape` on a tag of a `ComboBox` now only goes out of the tag, as in `TagsInput`. A dialog around the field stays open, and the next `Escape` does the usual action of `ComboBox`. If the list is open, one `Escape` closes the list and goes out of the tag.
