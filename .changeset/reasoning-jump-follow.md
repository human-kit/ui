---
'@human-kit/ui': patch
---

pr: #396

Fix `Reasoning.Content` when new text arrives right after a press on "jump to latest". The follow of the end could stop at once, because the move up that the removed button causes looked like a scroll of the user.
