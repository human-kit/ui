---
'@human-kit/ui': patch
---

A modal `Dialog`, `Drawer` or `Popover` starts to move at once when it opens and when it closes, also on a large page on a phone. The rest of the page becomes `inert`, and comes back, after the first frame of the motion.

Thus on a close the focus goes back to the trigger one or two frames later. Code of yours that moves the focus to the page right after the close works as before. A test that reads the focus or the `inert` of the page in the same task must wait for it.
