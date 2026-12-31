---
'@human-kit/ui': patch
---

pr: #406

A panel with `positioning={false}` (`Popover`, `Menu`, the date and time pickers, `Select`, `ComboBox`) stays until the `Drawer` or `Dialog` around it has left, when both close together. Before, it went at once and the sheet became smaller while it closed. You do not have to give the panel an exit of its own. An exit that you gave it works as before.
