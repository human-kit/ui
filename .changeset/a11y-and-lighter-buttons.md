---
'@human-kit/ui': minor
---

Accessibility and mount cost of the buttons and the controls built on them: Checkbox, CheckboxGroup, Switch, RadioGroup, Button, Toggle, ToggleGroup, Tabs, Tooltip, Dialog, Popover, Drawer, ComboBox, Collapsible, Accordion, Select and NumberField. The axe violations of these components are gone, and they mount faster with less memory: 1000 checkboxes take less than half the memory of before, 1000 buttons about a quarter, 100 tab strips about a third, and 200 collapsibles, 100 accordion items and 200 number fields mount in about a third less time.

DOM changes you can observe:

- Checkbox, Switch, RadioGroup.Item: the hidden native input is no longer inside the `role="checkbox"` / `role="switch"` / `role="radio"` element. It is now its previous sibling (`[data-checkbox-input]`, `[data-switch-input]`, `[data-radio-group-input]`), still `aria-hidden`, `tabindex="-1"` and absolutely positioned against the same parent. A focusable input inside a widget role failed axe `nested-interactive`. Code that looked for the input with `root.querySelector('input')` must use `root.previousElementSibling`.
- Checkbox, CheckboxGroup.Item, Switch, RadioGroup.Item: a `<label for>` that points to the hidden input, or a `<label>` that wraps it, now names the control as well. The component gives the label an id when it has none and sets `aria-labelledby` on the role element, unless you pass `aria-label` or `aria-labelledby`. Before, such a label named only the hidden input (axe `aria-toggle-field-name` in a CheckboxGroup).
- Button: each button no longer renders a `role="status"` span (`[data-button-live-region]`) to announce `pending`. One shared polite live region per document (`[data-live-announcer]`, appended to `body`) announces it. The span made a `role="tablist"` or `role="menu"` fail axe `aria-required-children`, and cost one element per button.
- Tabs.Tab, and the triggers of Collapsible, Accordion and Select and the NumberField increment and decrement buttons, render their own `<button>` instead of a `Button.Root`. They keep the same attributes (`data-button-root`, `data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`) and call your event handlers as before, without the `role="status"` span next to them. An `onfocusin` or `onfocusout` that you give a tab now runs: before, the handler of the tab replaced it.
- ComboBox.Popover: the panel has `role="presentation"` and `data-combobox-popover`, as Select.Popover does, instead of an unnamed `role="dialog"` (axe `aria-dialog-name`). The listbox inside is the popup of the input. You can still pass `role`.
- Checkbox, Switch, RadioGroup.Item, Button, Toggle, ToggleGroup, Tabs: `class` no longer defaults to `''`, so no empty `class` attribute renders when you pass none.
- The buttons listen to `pointerover` / `pointerout` and `focusin` / `focusout`, which Svelte delegates, instead of `pointerenter` / `pointerleave`, `mouseenter` / `mouseleave` and `focus` / `blur`. Your own handlers for those events still run; a listener for them is added only when you pass one.
- Tooltip: the trigger no longer gets listeners of its own. The tooltips of a document share five listeners on the document, in the capture phase, and a long press starts from them. A `pointerdown` on the trigger thus reaches the tooltip also when an element inside the trigger stops its propagation.

Behavior changes:

- Button, Toggle, Tabs.Tab and Tooltip.Trigger read the `children` snippet once, when they mount: rendering it from the prop cost about a sixth of the mount time and of the memory of a button. The content of the snippet stays reactive; a different snippet that you pass later is not rendered, and in development the component logs a warning. To change the snippet, mount the component again, for example with `{#key}`. The roots of Dialog, Popover and Drawer, ToggleGroup and Tabs.Panel render a new snippet as before.
- Button, Toggle, ToggleGroup, Tabs.Tab and Tabs.Panel render, when no attribute is left to spread at mount, a copy of their element that names each attribute and mounts faster. An attribute or handler whose name a parent spread adds later is still applied, and removed when the name goes away. The server always renders the spreading copy.
- Button, Toggle, Tooltip.Trigger: the render state that the `children` snippet receives is one object whose properties always read the current state, instead of a new object on each change. Reading its properties in the snippet works as before.

New:

- `createLongPress` in `@human-kit/ui/primitives`: the long press of the `longPress` action, for a caller that already receives the `pointerdown` events.
