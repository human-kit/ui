---
'@human-kit/ui': patch
---

`MessageList` keeps the focus in the list when the message that has it goes away or gets another id.
The next message takes it. Before, the focus went to the page, and the keys did not work.
