---
'@human-kit/ui': patch
---

Fix `MessageList` when its messages change while it is not displayed, as in a tab that is closed.
Another conversation did not show its end, the place of a user who read older messages moved, and
`scrollToMessage` did nothing.
