---
'@human-kit/ui': patch
---

Fix `MessageList` when a message gets another id, as when the server saves it. With
`anchor="start"`, the question left the top of the list and went to the bottom. When another message
came after it, such as the answer, `scrollToMessage` did not find the new id.
