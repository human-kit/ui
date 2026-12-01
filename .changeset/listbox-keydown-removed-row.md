---
'@human-kit/ui': patch
---

ListBox (virtualized): a jump past the window with Home, End or typeahead no longer logs Svelte's `derived_inert` warning. The row that had the focus is gone by the time the key reaches it, so it now ignores the key.
