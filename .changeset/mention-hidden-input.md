---
'@human-kit/ui': patch
---

Fix the form value of `Mention.Input` and `Mention.Textarea` with a `name`. A disabled field sent its
value, and a field with the `form` attribute did not send it to that form. They now work as a native
field does.
