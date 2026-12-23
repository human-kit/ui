---
'@human-kit/ui': patch
---

Button: show the keyboard focus while the button is disabled and has `focusableWhenDisabled`. The button kept the focus and its place in the tab order, but it had `data-focused` without `data-focus-visible`. Thus a focus style on `data-focus-visible` did not show. The move buttons of `TransferList` and a pending `ComboBox.Trigger` have the same correction.
