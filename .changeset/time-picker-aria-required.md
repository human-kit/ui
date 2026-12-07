---
'@human-kit/ui': patch
---

Fix an axe `aria-allowed-attr` violation in the required TimePicker. `aria-required` was on the `role="group"` element, which does not support it. Each segment, a spinbutton, now has it instead.
