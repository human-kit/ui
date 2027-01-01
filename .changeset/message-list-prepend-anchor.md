---
'@human-kit/ui': patch
---

MessageList: with Svelte 5.57.0 or earlier, and with 5.58 or later, the text stays in place when older messages come and the oldest message loses the line with its date. Before this correction, the list could move by the height of that line. 1.23.1 has this fault.
