---
'@human-kit/ui': patch
---

Lighter pass-through props. The code that applies the extra props of a part to its element is about a third smaller, which takes 0.1 to 0.15 kB (gzip) off every component that uses it. `Select.Root`, `Select.Label`, `Select.Trigger`, `Select.Value`, `ListBox`, `ListBox.Item`, `ComboBox.Input`, `ComboBox.Trigger` and the popover panel no longer spread their props on the client: a select mounts faster, and the select, combo box, list box and popover pages ship 0.9 to 2 kB (gzip) less.

A prop named like an attribute that one of these parts renders itself keeps the effect it had with the spread. On `ListBox`, `ListBox.Item` and the popover panel, and for the defaults of `ComboBox.Input` (`role`, `autocomplete`, `aria-haspopup`, `aria-expanded`, `aria-controls`, `aria-activedescendant`...), the prop replaces the attribute, and the attribute gets its own value back when the prop goes away. On `Select.Root`, `Select.Label`, `Select.Trigger`, `Select.Value`, `ComboBox.Trigger` and the state attributes of `ComboBox.Input` (`data-*`, `aria-readonly`, `aria-required`), the part keeps its own attribute, as before.

A handler that a `ListBox.Item` gets through its other props (`onclick`, `onkeydown`, `onpointerdown`...) now runs next to the handler of the item. Before, it replaced the handler of the item: an `onclick` on an item stopped the click from selecting it. The other parts already run both.
