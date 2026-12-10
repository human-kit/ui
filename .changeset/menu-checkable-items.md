---
'@human-kit/ui': minor
---

Menu: add `Menu.CheckboxItem`, `Menu.RadioGroup`, `Menu.RadioItem` and `Menu.ItemIndicator`. A checkbox item has `role="menuitemcheckbox"`, a bindable `checked` and `onCheckedChange`, and keeps the menu open by default. A radio group has a bindable `value` and `onValueChange`, and its items have `role="menuitemradio"` and close the menu as `Menu.Root` sets. Each checkable item sets `aria-checked`, `data-state` and `data-checked`. The items use the same keyboard, typeahead, pointer and submenu operation as `Menu.Item`, also in a context menu.
