---
'@human-kit/ui': minor
---

Menu: a `Menu.Content` can hold a list in place of menu items, for example a searchable submenu with an `Autocomplete`.

- When the panel opens, the focus goes to the input of an `Autocomplete` or a `ComboBox` in it. Before, the focus stayed on the panel, and the typed text went to the typeahead of the menu and did not filter the list. A panel without menu items moves the focus to its first focusable element, for example the option of a `ListBox`.
- A pick in a `ListBox` or an `Autocomplete` in the panel closes all of the menus and moves the focus back to the trigger, as a `Menu.RadioItem` does. The new `closeOnSelect` prop of `ListBox` and `Autocomplete.List` controls this. The default for a single selection is the `closeOnSelect` value of the menu, and a multiple selection keeps the menu open. A `Select` or a `ComboBox` in a menu closes only its own list.
- In a text input that contains text, `ArrowLeft` moves the caret. Before, it closed the submenu.
