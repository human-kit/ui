---
'@human-kit/ui': minor
---

pr: #286

Add `MessageList`, the transcript of a chat. It starts at the latest message, also in the HTML of the server, and it follows an answer that streams until the user scrolls up.

- Only the messages near the viewport are in the page. The messages can have any height, and the line at the top stays in place when a height changes, when the phone turns, or when older messages come.
- `anchor="start"` puts a new question at the top, and the answer grows below it.
- `MessageList.ScrollToLatest` shows the number of unread messages, and `bind:context` gives `scrollToMessage(key)`.
- A message that comes live has `data-entering` for an enter animation. The context gives `firstUnreadKey` for a "New messages" divider, and `firstVisibleKey` for a date that stays at the top.
- The keyboard moves between the messages, and a screen reader reads each answer one time, when it is complete.
