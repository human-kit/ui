---
'@human-kit/ui': patch
---

Fix the suggestions of `Mention.Input` and `Mention.Textarea` when your code replaces the value, such
as with an empty one after a send. They stayed open with no mention in the text, and the next Enter
put a mention there.
