---
'@human-kit/ui': minor
---

Accessibility and mount cost of Checkbox, CheckboxGroup, Switch, RadioGroup, Button, Toggle, ToggleGroup, Tabs, Tooltip, Dialog, Popover, Drawer and ComboBox. The axe violations of these components are gone. These components now mount faster and use less memory: 1000 checkboxes take less than half the memory of before, 1000 buttons about a quarter, and 100 tab strips about a third.

DOM changes you can observe:

- Checkbox, Switch, RadioGroup.Item: the hidden native input is no longer inside the `role="checkbox"` / `role="switch"` / `role="radio"` element. It is now its previous sibling (`[data-checkbox-input]`, `[data-switch-input]`, `[data-radio-group-input]`), still `aria-hidden`, `tabindex="-1"` and absolutely positioned against the same parent. A focusable input inside a widget role failed axe `nested-interactive`. Code that looked for the input with `root.querySelector('input')` must use `root.previousElementSibling`.
- Checkbox, CheckboxGroup.Item, Switch, RadioGroup.Item: a `<label for>` that points to the hidden input, or a `<label>` that wraps it, now names the control as well. The component gives the label an id when it has none and sets `aria-labelledby` on the role element, unless you pass `aria-label` or `aria-labelledby`. Before, such a label named only the hidden input (axe `aria-toggle-field-name` in a CheckboxGroup).
- Button: each button no longer renders a `role="status"` span (`[data-button-live-region]`) to announce `pending`. One shared polite live region per document (`[data-live-announcer]`, appended to `body`) announces it. The span made a `role="tablist"` or `role="menu"` fail axe `aria-required-children`, and cost one element per button.
- ComboBox.Popover: the panel has `role="presentation"` and `data-combobox-popover`, as Select.Popover does, instead of an unnamed `role="dialog"` (axe `aria-dialog-name`). The listbox inside is the popup of the input. You can still pass `role`.
- Checkbox, Switch, RadioGroup.Item, Button, Toggle, ToggleGroup, Tabs: `class` no longer defaults to `''`, so no empty `class` attribute renders when you pass none.
- Checkbox, Switch, RadioGroup.Item, Button, Toggle: the components listen to `pointerover` / `pointerout` and `focusin` / `focusout`, which Svelte delegates, instead of `pointerenter` / `pointerleave`, `mouseenter` / `mouseleave` and `focus` / `blur`. Your own handlers for those events still run; a listener for them is added only when you pass one.
- Tabs.Tab renders its own `<button>` instead of a `Button.Root`, with the same attributes. An `onfocusin` or `onfocusout` that you give a tab now runs: before, the handler of the tab replaced it.
- Tooltip: the trigger no longer gets listeners of its own. The tooltips of a document share five listeners on the document, in the capture phase, and a long press starts from them. A `pointerdown` on the trigger thus reaches the tooltip also when an element inside the trigger stops its propagation.

Behavior changes:

- Button, Toggle, ToggleGroup, Tabs.Tab, Tabs.Panel, Tooltip.Trigger, and the roots of Dialog, Popover and Drawer read the `children` snippet once, when they mount. A different snippet that you pass later does not replace it; the content of the snippet stays reactive. To change the snippet, remount the component, for example with `{#key}`.
- Button, Toggle, ToggleGroup, Tabs.Tab and Tabs.Panel choose at mount between a copy of their element that spreads the attributes they do not name and copies that name each attribute, which mount faster. The choice goes by the names of the attributes given at mount, not by their values: an attribute whose value changes, or goes to `undefined` and back, stays up to date. An attribute whose name a parent spread adds after the mount is not applied. The server always renders the spreading copy.
- Button, Toggle, Tooltip.Trigger: the render state that the `children` snippet receives is one object whose properties always read the current state, instead of a new object on each change. Reading its properties in the snippet works as before.

New:

- `createLongPress` in `@human-kit/ui/primitives`: the long press of the `longPress` action, for a caller that already receives the `pointerdown` events.
