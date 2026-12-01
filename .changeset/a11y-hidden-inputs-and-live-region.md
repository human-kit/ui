---
'@human-kit/ui': minor
---

Accessibility and mount cost of Checkbox, CheckboxGroup, Switch, RadioGroup, Button, Toggle, ToggleGroup, Tabs and ComboBox. The axe violations of these components are gone. These components, and the triggers that are built on Button (Dialog, Popover, Tooltip, Drawer), now mount faster and use less memory: 1000 checkboxes take less than half the memory of before, and 1000 buttons about a third.

DOM changes you can observe:

- Checkbox, Switch, RadioGroup.Item: the hidden native input is no longer inside the `role="checkbox"` / `role="switch"` / `role="radio"` element. It is now its previous sibling (`[data-checkbox-input]`, `[data-switch-input]`, `[data-radio-group-input]`), still `aria-hidden`, `tabindex="-1"` and absolutely positioned against the same parent. A focusable input inside a widget role failed axe `nested-interactive`. Code that looked for the input with `root.querySelector('input')` must use `root.previousElementSibling`.
- Checkbox, CheckboxGroup.Item, Switch, RadioGroup.Item: a `<label for>` that points to the hidden input, or a `<label>` that wraps it, now names the control as well. The component gives the label an id when it has none and sets `aria-labelledby` on the role element, unless you pass `aria-label` or `aria-labelledby`. Before, such a label named only the hidden input (axe `aria-toggle-field-name` in a CheckboxGroup).
- Button: each button no longer renders a `role="status"` span (`[data-button-live-region]`) to announce `pending`. One shared polite live region per document (`[data-live-announcer]`, appended to `body`) announces it. The span made a `role="tablist"` or `role="menu"` fail axe `aria-required-children`, and cost one element per button.
- ComboBox.Popover: the panel has `role="presentation"` and `data-combobox-popover`, as Select.Popover does, instead of an unnamed `role="dialog"` (axe `aria-dialog-name`). The listbox inside is the popup of the input. You can still pass `role`.
- Checkbox, Switch, RadioGroup.Item, Button, Toggle, Tabs: `class` no longer defaults to `''`, so no empty `class` attribute renders when you pass none.
- Checkbox, Switch, RadioGroup.Item, Button, Toggle: the components listen to `pointerover` / `pointerout` and `focusin` / `focusout`, which Svelte delegates, instead of `pointerenter` / `pointerleave`, `mouseenter` / `mouseleave` and `focus` / `blur`. Your own handlers for those events still run; a listener for them is added only when you pass one.
- Button, Toggle: the render state that the `children` snippet receives is one object whose properties always read the current state, instead of a new object on each change. Reading its properties in the snippet works as before.
