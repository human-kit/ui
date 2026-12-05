---
'@human-kit/ui': patch
---

Lighter pass-through props. The code that applies the extra props of a part to its element is about a third smaller, which takes 0.1 to 0.15 kB (gzip) off every component that uses it. `Select.Root`, `Select.Label`, `Select.Trigger`, `Select.Value`, `ListBox`, `ListBox.Item`, `ComboBox.Input`, `ComboBox.Trigger` and the popover panel no longer spread their props on the client: a select mounts faster, and the select, combo box, list box and popover pages ship 0.9 to 2 kB (gzip) less.

A prop named like an attribute that one of these parts renders itself (`data-state`, `aria-selected`, `tabindex` on a list...) no longer replaces it; `role`, `aria-modal` and the other attributes of the popover panel can still be replaced. A handler that a `ListBox.Item` gets through its other props (`onclick`, `ondblclick`...) now runs next to the handler of the item instead of in its place.
