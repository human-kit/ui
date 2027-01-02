---
'@human-kit/ui': patch
---

The first press of a screen reader on `NumberField.Increment` or `NumberField.Decrement` now always steps the value. Before, it did nothing after a mouse press that reached the minimum or the maximum, or that ended outside the button.
