---
'@human-kit/ui': patch
---

`Composer` no longer sends an empty message. The send key and `submit()` called `onSubmit` also for a
message of spaces and line breaks only, or with nothing in it. Now they do not, and `submit()` returns
`false`. A message with a chip, an image or an attachment and no text is still sent.
