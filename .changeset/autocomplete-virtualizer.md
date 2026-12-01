---
'@human-kit/ui': minor
---

Autocomplete: `Autocomplete.List` takes an opt-in `virtualizer`. Give the root its `items` (and `getItemKey` / `getItemText`) and only the rows near the viewport are rendered, while filtering, navigation and typeahead still cover the whole list.
