---
'@human-kit/ui': patch
---

`Mention.Input` and `Mention.Textarea` erased the text that a person typed before the page hydrated, with all Svelte versions. The field keeps the text now, and the value gets it. 1.23.1 and earlier have this fault.
