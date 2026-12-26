---
'@human-kit/ui': patch
---

Fix the send key of `Composer` while an attachment uploads or has failed. The message was not sent, which is correct, but Enter then added an empty paragraph, a list item or a line break, and the message went out with it later. With `submitOn="mod+enter"`, the same happened in a code block. The send key now changes nothing in these states. `submit()` still returns `false`, and the key for a new block works as before.
