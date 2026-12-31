---
'@human-kit/ui': patch
---

pr: #292

A screen reader now hears which tag a `ComboBox` removed, by key or with `ComboBox.TagRemove`, in the language of `LocaleProvider`. If the parent refuses the removal, `ComboBox` says nothing, and the tag keeps its label. `ComboBox.Status` does not speak on top of the removed tag: if the removal changes the number of results, it speaks again at the next change of the user.
