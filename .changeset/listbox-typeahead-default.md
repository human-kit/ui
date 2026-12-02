---
'@human-kit/ui': minor
---

ListBox: typeahead is on by default, as the WAI-ARIA listbox pattern recommends. Type a character and the focus moves to the next option whose text starts with it. Give `typeahead={false}` to turn it off. With `disableFocusHandling`, the default stays `false`, because the characters go to the element that has the focus, for example a combobox input.
