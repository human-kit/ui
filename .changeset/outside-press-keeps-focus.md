---
'@human-kit/ui': patch
---

A press outside a modal drawer or a modal popover that stays open no longer takes the focus out of it. This is for `shouldCloseOnInteractOutside={false}`, and for a parent that refuses the close, also of a dialog. When a drawer with `modal="trap-focus"` stays open, the press goes to the page. A `Popover.Content` without a root keeps the focus when its parent ignores a close.
