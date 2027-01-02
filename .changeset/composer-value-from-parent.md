---
'@human-kit/ui': patch
---

Fix `Composer` when your code gives back another value than the one that the user made, such as a
shorter text. The editor did not show it, so the user saw a text that was not in `value`. A new
`value` also keeps the caret in its place now, and only the part that changed is made again.
