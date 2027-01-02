---
'@human-kit/ui': patch
---

A `Menu`, a non-modal `Popover`, a `NavigationMenu`, a `Select` and a `ComboBox` close when the user presses in an `<iframe>` of the page, such as a map or a video. Before, they stayed open, because the page gets no press and no focus event for it.
