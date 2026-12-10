---
'@human-kit/ui': patch
---

Menu and Popover: the focus returns to the trigger after a close only when the focus is on nothing or on the trigger. The fix also applies to Select, the date pickers and the time picker, which use a popover. Before, a press on a second trigger in the frame after `Escape` opened a second menu, and the late focus return then closed it again. A frame can be long in a background tab, so this occurred in real use.
