---
'@human-kit/ui': patch
---

pr: #403

An `Escape` that cancels an IME composition no longer closes the layer around the field.

This applies to Dialog, Drawer, Popover, Menu, NavigationMenu, Toast, Tooltip, and the Chart tooltip.

The keys of a composition also stay in NumberField, PinInput, the ColorPicker hex field, SearchField, and Toolbar. Table, DataGrid, and Tree ignore them too.
