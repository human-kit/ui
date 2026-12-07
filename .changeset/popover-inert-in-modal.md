---
'@human-kit/ui': patch
---

Fix a ComboBox or Select list that was inert inside a modal Dialog or Drawer. Since 1.11.0 the list panel is `role="presentation"`, and the modal hide spared only surfaces with a dialog role, so the options could not be chosen. Every `Portal` now has a `data-hk-portal` marker, and the modal hide keeps each portal that is in the document after the modal. The exemption no longer depends on a role or on an attribute of the surface. `Popover.Content` also marks its panel `data-top-layer`. A surface that is already after the modal when the modal activates, such as an open tooltip, is no longer hidden.
