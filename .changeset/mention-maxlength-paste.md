---
'@human-kit/ui': patch
---

Fix a paste of mentions that `maxlength` cuts in `Mention.Input` and `Mention.Textarea`: all the mentions of the paste became plain text. The mentions that go in whole stay.
