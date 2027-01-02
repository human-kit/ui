---
'@human-kit/ui': patch
---

The parts of `NumberField` show `data-focus-within` in a shadow root and in a second document. Before, they looked for the focus in the main document only.
