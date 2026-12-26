---
'@human-kit/ui': patch
---

Show the press in the same way on each control, and keep a long press from selecting its label.

- `data-pressed` is now also on `Dropzone`, `Breadcrumbs.Link`, `ColorPicker.Swatch` and `ColorPicker.EyeDropper`. It is on the toggles and buttons of the Composer toolbar, and on `Reasoning.JumpToLatest`, `Reasoning.StepCopy` and `Reasoning.StepRetry`. It is on `Menu.SubmenuTrigger`, on `Sortable.Handle` and the Kanban handles, and on a section row of Table or DataGrid with an `onAction`. The items of a menu show it for `Enter` and the space bar too.
- The press of a finger ends when the finger leaves the control or starts a scroll, on each part. In a menu, the item stayed pressed until the finger went up. A NumberField button stops its steps when the finger leaves it.
- While a finger is on a control, a long press does not select the label or open the callout of iOS, and a double tap does not zoom. A mouse selects as before. A link keeps its menu, and inputs and the text around a control are not changed. A class of yours for `user-select` or `touch-action` wins, also from a cascade layer.
