---
'@human-kit/ui': patch
---

ListBox (virtualized): Home, End, the arrows, typeahead and Ctrl+A walk the whole collection, not only the rendered rows. A target outside the window is scrolled in and then takes the focus. A new `getItemText` prop gives typeahead the text of rows that are not rendered.
