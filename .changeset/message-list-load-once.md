---
'@human-kit/ui': patch
---

Fix the `onReachStart` of `MessageList`. When a message went away while the older ones loaded, the
list called it a second time, and the same messages loaded two times.
