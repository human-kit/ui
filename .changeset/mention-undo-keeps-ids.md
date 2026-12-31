---
'@human-kit/ui': patch
---

pr: #395

Fix `Mention.Input` and `Mention.Textarea` when a deleted or cut mention comes back. An undo, a redo or a paste gave back the text of the mention but not its id. The undo and redo of the browser now bring back the mention, and a copy or cut and a paste keep it between mention fields. Other apps get the plain text.
