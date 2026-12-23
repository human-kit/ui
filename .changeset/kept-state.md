---
'@human-kit/ui': patch
---

Fixes from a check of the published components:

- A component with a spread keeps its state when another prop of the object changes. `<Input {...props} />` lost the typed text when `props.disabled` changed, and a `Dialog`, a `Select` and the other components went back to the value of the parent. Now a component follows the parent only when the parent passes a different value.
- In Safari, a second non-modal `Popover` that you open while the first one is open does not close at once.
- `Switch.Root` with `checked` and no binding shows the first press.
- `Select` and `ComboBox` do not warn about `value` and `defaultValue` when you give only `defaultValue`.
