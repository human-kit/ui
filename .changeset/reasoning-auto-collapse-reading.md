---
'@human-kit/ui': patch
---

pr: #396

Fix `Reasoning.Root` with `autoCollapse`: the content no longer closes while the user reads it. It stays open after a scroll up or a press on a control in it, with a text selection in it, and when the user opened it by hand before the run. When the user did not touch the content, it closes as before.
