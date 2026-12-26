---
'@human-kit/ui': minor
---

Add the Menubar component, a row of menus like the menu bar of a desktop application, with `Root`, `Menu`, `Trigger` and `Content`. Each menu is a `Menu`, thus the items, the checkbox and radio items, the groups and the submenus are the parts of `Menu`, also as `Menubar.Item` and so on. The arrow keys go from one menu to the next one and keep a menu open, also from a submenu. The pointer changes the menu when it goes over a different name while a menu is open, and one tap does the same. It has a typeahead, `orientation`, `loop`, `disabled` for one menu or for the bar, `bind:value` for the open menu, and right-to-left keys, with the submenus included.
