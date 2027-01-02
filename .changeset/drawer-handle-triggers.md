---
'@human-kit/ui': patch
---

When many `Drawer.Trigger` parts share one drawer with a `handle`, only the trigger that opened the drawer shows it, in `aria-expanded` and `data-pressed`. Before, all of them looked pressed, and a screen reader said that each one was expanded.
