---
'@human-kit/ui': patch
---

Fix the first focus of a Dialog, an AlertDialog, a Drawer and each other panel that keeps the focus. A Menu or a Select that opened in it before its first frame lost the focus, and the next key went to the trigger.
