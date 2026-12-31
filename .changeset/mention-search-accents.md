---
'@human-kit/ui': patch
---

pr: #395

Fix the default search of `Mention` and `Composer.Mention`: a query with no accents found no name with accents, for example `@gomez` for `Gómez`. The search now ignores the accents, as `ComboBox` does.
