---
'@human-kit/ui': patch
---

`Menu` and `Menubar`: a selection closes the full menu from a submenu at any depth. From the second level of submenus, only that submenu and the one above it closed, and the root menu stayed open. Each level now closes one time, the deepest one first, with the reason `item-select`, and the focus goes back to the trigger. The focus also goes back when your code closes the root menu during the selection, in `onAction` or in the `onOpenChange` of a submenu.
