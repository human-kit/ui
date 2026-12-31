---
'@human-kit/ui': patch
---

`TagsInput` with Svelte before 5.38.5: with a `ComboBox`, the text of the option that you picked stayed in the field. Text typed before the page hydrated also stayed in the field after it became tags. The field now keeps only the text that is not a tag. 1.23.1 and earlier have this fault.
