---
'@human-kit/ui': patch
---

Fix a ComboBox or Select list that was inert inside a modal Dialog or Drawer. Since 1.11.0 the list panel is `role="presentation"`, and the modal hide only spared surfaces with a dialog role, so the options could not be chosen. `Popover.Content` now marks its panel `data-top-layer`, whatever its role. A top layer that is already in the document after the modal, such as an open tooltip, is no longer hidden when the modal activates. Tooltips opened inside a modal stay visible to assistive technology.
