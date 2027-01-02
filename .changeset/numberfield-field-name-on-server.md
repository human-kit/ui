---
'@human-kit/ui': patch
---

A `NumberField` that gets its `name` from `Field.Root` now has its hidden input in the HTML of the server. Before, a form sent without JavaScript, or before hydration, had no value for that field.
