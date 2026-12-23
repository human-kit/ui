---
'@human-kit/ui': patch
---

`Composer` with `submitOn="enter"` and a real keyboard connected to an Android phone: Shift+Enter could send the message when the phone was slow. The Enter arrives after the user lets go of Shift, and the composer took it for a plain Enter. It now adds a line, and a plain Enter right after it sends.
