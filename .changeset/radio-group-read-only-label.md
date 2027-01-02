---
'@human-kit/ui': patch
---

A press on the `<label>` of an option of a read-only `RadioGroup` no longer removes the answer from
the form. The group showed the same option, and the form sent no value.
