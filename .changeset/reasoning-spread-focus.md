---
'@human-kit/ui': patch
---

Fix the `autoCollapse` of `Reasoning.Root` when the parent spreads its props. The content closed at the
end of the run also with the focus in it, and the focus was lost.
