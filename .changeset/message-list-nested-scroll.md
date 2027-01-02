---
'@human-kit/ui': patch
---

Fix the keyboard scroll of a part of a message, such as an open `Reasoning.Content` in a `MessageList`.
`Page Up`, `Page Down`, `Home` and `End` moved the focus to another message. They now scroll the part
with the focus to its end first.
