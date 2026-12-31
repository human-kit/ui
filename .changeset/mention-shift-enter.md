---
'@human-kit/ui': patch
---

pr: #395

Fix `Shift+Enter` with the suggestions of `Mention.Textarea` or `Composer.Mention` open. It inserted the active suggestion, and it now adds a new line. In `Mention.Input`, which has no new line, `Shift+Enter` still does the same as `Enter`, also while the suggestions load: it does not submit the form.
