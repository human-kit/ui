---
'@human-kit/ui': patch
---

Fix the count of new messages in `MessageList` when one of them goes away. The list counted a message
that was not there, and `firstUnreadKey` stayed on it, so the "New messages" divider went away too.
