---
'@human-kit/ui': patch
---

Accept a binding to an element that is not set yet. A component of yours that forwards `bind:element` gives `undefined` until something binds it, and Svelte then threw `props_invalid_value` for 104 parts. The same is true for `bind:triggerRef` of `Dialog`, `Drawer`, `Menu`, `Popover` and `Tooltip`. The parts now take `undefined` and `null`, and write the element when it comes.
