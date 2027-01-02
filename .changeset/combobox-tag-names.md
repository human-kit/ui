---
'@human-kit/ui': patch
---

`ComboBox`: in the multiple mode, a tag shows the name of its value while the list is closed, as the input of the single mode does. The name comes from `items` on the root, also in the server HTML and when `items` comes later. Before, a value that was selected at the start showed its id until the list opened. Without `items`, a tag keeps the name of an option that was in the list. Before, the id came back when the list closed or when the filter removed the option.
