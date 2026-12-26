---
'@human-kit/ui': patch
---

`Select`: in Firefox, the message of a refused submit goes away when the list opens. It stayed over the page after a selection, and could be over the submit button.

`Select`: in Safari, the trigger has the focus after a press on it closes the list. The focus was on the body, and the arrow keys did nothing.
