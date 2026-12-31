---
'@human-kit/ui': patch
---

pr: #395

Fix a drag of a mention in `Mention.Input` and `Mention.Textarea`: a mention that the user dragged inside a field, or to another mention field, became plain text. In WebKit a drag still gives plain text: WebKit removes the data that a page adds to it.
