---
'@human-kit/ui': patch
---

`Form.Root` does not validate a field that a `<fieldset disabled>` disables, as the browser does not.
A required `CheckboxGroup` or `Select` in it stopped each submit with an error that the user could
not correct.
