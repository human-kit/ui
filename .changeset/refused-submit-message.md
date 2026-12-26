---
'@human-kit/ui': patch
---

In Firefox, the message of a refused submit no longer stays over the page. It goes away at the next key or press, as it does for a native control.

- `Checkbox`, `Switch`, `RadioGroup`: the message was over the control, and a press on the control did nothing. It is now under the control.
- `Select`, `RadioGroup`, `ComboBox`, `NumberField`: the message stayed after the user gave a value, and it could take the press on the submit button.
