---
'@human-kit/ui': patch
---

Fix a floating panel that has less room than its content. The panel got a `max-height`, but its content went out of the box, over the trigger, for example the calendar of a date picker on a phone that is turned on its side. The panel now scrolls its content when the content does not fit in the room, and a panel that sets its own `overflow` keeps it. An arrow that sticks out under the box is not content, so it does not start a scroll for a panel that fits.
