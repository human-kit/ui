---
'@human-kit/ui': patch
---

NumberField and PinInput ship less code. Their hidden form inputs are kept up to date in place instead of through a template block, the visible inputs are written directly instead of with a two-way binding, and `class` reaches the element with the other props. Behavior, markup and the public API are unchanged.
