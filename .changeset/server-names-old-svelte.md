---
'@human-kit/ui': patch
---

Names that the server wrote stayed on the page with old Svelte versions. Before 5.34.5: a `ColorPicker` or a `Drawer` with no label or title kept an `aria-labelledby` that points to nothing. Before 5.33.5: a `ColorPicker` with a label also kept the default `aria-label`. Hydration removes them now. 1.23.1 and earlier have this fault.
