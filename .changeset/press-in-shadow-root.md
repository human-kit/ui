---
'@human-kit/ui': patch
---

A trigger in a shadow root closes its non-modal `Popover` with a press. Before, the press counted as one outside: the panel closed, and the click opened it again.
