---
'@human-kit/ui': patch
---

`NumberField.ScrubArea` does nothing in a `<fieldset disabled>`. Before, a drag changed the value of the disabled field.
